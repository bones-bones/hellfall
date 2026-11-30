import { FieldValue, Firestore } from '@google-cloud/firestore';
import { HCCard, HCKind, HCImageStatus, SetCode } from '@hellfall/shared/types';
import {
  getDefaultCard,
  isValidV4UUID,
  semiSplit,
  setDerivedProps,
  splitMasterpiecePostcard,
  toSetCode,
} from '@hellfall/shared/utils';
import {
  cardToFirestore,
  cardUpdate,
  cardsCollection,
  firestoreCard,
} from '@hellfall/shared/utils/firestore';
import {
  withCors,
  env,
  requirePostcardAuth,
  HandlerRequest,
  HandlerResponse,
} from '../lib/index.ts';
import { BodyTooLargeError, IMAGE_JSON_BODY_LIMIT, readJsonBody } from '../lib/readJsonBody.ts';
import { scheduleCatalogPublish } from '../../lib/publishCatalog.ts';
import { uploadImageBase64ToGcs } from '../../lib/imageGcs.ts';
import { cardMap } from '../cardMap.ts';
import { resolvePostcardAcceptedOrder } from './acceptedOrder.ts';
import { respondPostcardError } from './errors.ts';
import { resolvePostcardHcid } from './hcid.ts';
import { PostcardBody, PostcardKind, RollbackBody } from './types.ts';

const db = new Firestore({ databaseId: env.FIRESTORE_DATABASE_ID });
const cardsCol: cardsCollection = db.collection(env.FIRESTORE_CARDS_COLLECTION);

function postcardBodyContext(
  body: PostcardBody | RollbackBody | undefined,
  action: string | null
): Record<string, unknown> {
  if (!body) return { action: action ?? 'upsert' };
  if (action === 'rollback') {
    const rollback = body as RollbackBody;
    return {
      action: 'rollback',
      docId: rollback.docId,
      wasCreate: rollback.wasCreate,
      hasPrevious: Boolean(rollback.previous),
    };
  }
  const postcard = body as PostcardBody;
  return {
    action: action ?? 'upsert',
    kind: postcard.kind ?? 'card',
    name: postcard.name,
    hcid: postcard.hcid,
    set: postcard.set,
    hasImageUrl: Boolean(postcard.image?.trim()),
    hasImageBase64: Boolean(postcard.imageBase64?.trim()),
    imageMimeType: postcard.imageMimeType,
  };
}

const newCardId = () => crypto.randomUUID();

/** Only accept https image URLs under the configured card-image GCS bucket. */
function isAllowedPostcardImageUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    const bucket = env.IMAGE_GCS_CARD_IMAGE_BUCKET;
    const hostOk =
      parsed.hostname === 'storage.googleapis.com' ||
      parsed.hostname === `${bucket}.storage.googleapis.com`;
    if (!hostOk) return false;
    if (parsed.hostname === 'storage.googleapis.com') {
      const prefix = `/${bucket}/`;
      return parsed.pathname === `/${bucket}` || parsed.pathname.startsWith(prefix);
    }
    return true;
  } catch {
    return false;
  }
}
const newUnlessValid = (id?: string) => (id && isValidV4UUID(id) ? id : newCardId());

/** Resolve print UUID for GCS image keys — never use hcid as the object key. */
function resolvePostcardCardId(
  body: PostcardBody,
  // existing: { id: string; data: () => firestoreCard | undefined } | null,
  previous: firestoreCard | null
): string {
  if (previous?.id) {
    return newUnlessValid(previous.id);
  }
  if (body.hcid) {
    return newUnlessValid(cardMap.getFromHCID(body.hcid)?.id);
  }
  return newCardId();
}

function buildStubCard(
  body: Required<Pick<PostcardBody, 'name' | 'image' | 'creators'>> & PostcardBody,
  order: { accepted_order: string; collector_number: string }
): HCCard.Any {
  const kind = body.kind === 'token' ? HCKind.Token : HCKind.Card;
  const set = (kind === HCKind.Token ? 'HCT' : toSetCode(body.set ?? '') ?? body.set) as SetCode;
  const hcid = body.hcid?.trim() || body.name;

  const { name } = splitMasterpiecePostcard(body.name);

  const card = getDefaultCard(
    kind,
    false,
    {
      hcid,
      name,
      set,
      image: body.image,
      image_status: HCImageStatus.HighRes,
      creators: semiSplit(body.creators),
      accepted_order: order.accepted_order,
      collector_number: order.collector_number,
    },
    kind === HCKind.Token ? {} : { oracle_text: '' }
  );

  card.id = newCardId();
  card.oracle_id = newCardId();
  setDerivedProps(card, ['not-transcribed']);
  if (!isValidV4UUID(card.id)) {
    throw new Error('failed_to_generate_card_id');
  }
  return card;
}

/** Trailing `(Alias Name)` — only used when the paren text matches a real card. */
function oracleIdFromTrailingParenAlias(name: string): string | undefined {
  const match = name.match(/\(([^()]+)\)\s*$/);
  if (!match) {
    return undefined;
  }
  const alias = match[1];
  if (!alias) {
    return undefined;
  }
  const oracleId = cardMap.getOracleIDFromName(alias);
  return oracleId ? oracleId : undefined;
}

/** Reuse previous / catalog / Firestore oracle_id; mint only when truly new. */
function resolvePostcardOracleId(body: PostcardBody, previous: firestoreCard | null): string {
  if (previous?.oracle_id) {
    return newUnlessValid(previous.oracle_id);
  }
  const { name, code } = splitMasterpiecePostcard(body.name ?? '');
  const fromAlias = oracleIdFromTrailingParenAlias(name);
  if (fromAlias) {
    return fromAlias;
  }
  const setCode: string = toSetCode(body.set ?? '') ?? body.set ?? '';
  // SCL is weird because it can show up at the beginning of a set id, or the end (in case of veto)
  const isSCL = setCode.split('_').includes('SCL');
  if (!isSCL && !code) {
    return newCardId();
  }
  return newUnlessValid(cardMap.getOracleIDFromName(name));
}

function validatePostcardBody(
  body: PostcardBody
): body is Required<Pick<PostcardBody, 'name' | 'creators'>> &
  PostcardBody & { set: string } & ({ image: string } | { imageBase64: string }) {
  const hasImageUrl = typeof body.image === 'string' && body.image.trim();
  const hasImageBase64 = typeof body.imageBase64 === 'string' && body.imageBase64.trim();
  return Boolean(
    typeof body.name === 'string' &&
      body.name.trim() &&
      (hasImageUrl || hasImageBase64) &&
      typeof body.creators === 'string' &&
      (body.kind === 'token' || (typeof body.set === 'string' && body.set.trim()))
  );
}

const deleteField = FieldValue.delete();

type PostcardUpsertResult = {
  docId: string;
  /** Hellfall print UUID (card ``id`` field) — use for Mork veto ``uuid:`` line and sheet BB. */
  id: string;
  printId: string;
  oracle_id: string;
  hcid: string;
  accepted_order: string;
  collector_number: string;
  wasCreate: boolean;
  imageUrl: string;
  previous: firestoreCard | null;
  isReplacingScryfall: boolean;
};

function buildPostcardUpsertResult(params: {
  firestoreDocId: string;
  printId: string;
  oracle_id: string;
  hcid: string;
  accepted_order: string;
  collector_number: string;
  wasCreate: boolean;
  imageUrl: string;
  previous: firestoreCard | null;
  isReplacingScryfall: boolean;
}): PostcardUpsertResult {
  if (!isValidV4UUID(params.printId)) {
    throw new Error('failed_to_generate_card_id');
  }
  if (!isValidV4UUID(params.firestoreDocId)) {
    throw new Error('failed_to_generate_card_id');
  }
  return {
    docId: params.firestoreDocId,
    id: params.printId,
    printId: params.printId,
    oracle_id: params.oracle_id,
    hcid: params.hcid,
    accepted_order: params.accepted_order,
    collector_number: params.collector_number,
    wasCreate: params.wasCreate,
    imageUrl: params.imageUrl,
    previous: params.previous,
    isReplacingScryfall: params.isReplacingScryfall,
  };
}

async function resolveImageUrl(body: PostcardBody, cardId: string): Promise<string> {
  if (typeof body.imageBase64 === 'string' && body.imageBase64.trim()) {
    const name = body.name?.trim() || 'image';
    try {
      return await uploadImageBase64ToGcs(body.imageBase64, cardId, name, body.imageMimeType);
    } catch (err) {
      console.error(
        '[postcard] gcs image upload failed',
        {
          cardId,
          name,
          bucket: env.IMAGE_GCS_CARD_IMAGE_BUCKET,
        },
        err
      );
      throw err;
    }
  }
  if (typeof body.image === 'string' && body.image.trim()) {
    const imageUrl = body.image.trim();
    if (!isAllowedPostcardImageUrl(imageUrl)) {
      throw new Error('invalid_image_url');
    }
    return imageUrl;
  }
  throw new Error('invalid_body');
}

async function upsertPostcard(body: PostcardBody) {
  if (!validatePostcardBody(body)) {
    throw new Error('invalid_body');
  }

  const kind: PostcardKind = body.kind === 'token' ? HCKind.Token : HCKind.Card;
  const setId = kind === 'token' ? 'HCT' : body.set;
  const { hcid, existing } = await resolvePostcardHcid(body, kind, setId, cardsCol);
  const previous: firestoreCard | null = existing?.data() ?? null;

  // Currently, for token completeness, scryfall tokens as pulled into the db. As more tokens get added, we can replace the scryfall ones.
  const isReplacingScryfall =
    !!previous &&
    previous.kind == 'scryfall' &&
    previous.set == 'SFT' &&
    setId == 'HCT' &&
    kind == 'token';
  const cardId = isReplacingScryfall ? newCardId() : resolvePostcardCardId(body, previous);
  const oracle_id = resolvePostcardOracleId(body, previous);

  const imageUrl = await resolveImageUrl(body, cardId);
  const bodyWithImage = { ...body, image: imageUrl };
  const order = await resolvePostcardAcceptedOrder(body, setId, previous, cardsCol);

  if (existing?.exists && previous) {
    const update: cardUpdate = {
      name: splitMasterpiecePostcard(body.name).name,
      image: imageUrl,
      image_status: HCImageStatus.HighRes,
      creators: semiSplit(body.creators),
      set: setId as SetCode,
    };
    update.hcid = hcid;
    if (!previous.accepted_order?.trim()) {
      update.accepted_order = order.accepted_order;
      update.collector_number = order.collector_number;
    }
    if (cardId !== previous.id) {
      update.id = cardId;
      if (previous.id_is_scryfall) {
        update.id_is_scryfall = deleteField;
      }
    }
    if (kind !== previous.kind) {
      update.kind = kind;
    }
    if (oracle_id !== previous.oracle_id) {
      update.oracle_id = oracle_id;
      if (previous.oracle_id_is_scryfall) {
        update.oracle_id_is_scryfall = deleteField;
      }
    }
    await existing.ref.update(update);
    scheduleCatalogPublish();
    return buildPostcardUpsertResult({
      firestoreDocId: existing.id,
      printId: cardId,
      oracle_id,
      hcid,
      accepted_order: order.accepted_order,
      collector_number: order.collector_number,
      wasCreate: false,
      imageUrl,
      previous,
      isReplacingScryfall,
    });
  }

  const stub = buildStubCard({ ...bodyWithImage, kind, set: setId, hcid }, order);
  stub.id = cardId;
  stub.oracle_id = oracle_id;
  const fireDoc = cardToFirestore(stub);
  if (!isValidV4UUID(fireDoc.id ?? '')) {
    throw new Error('failed_to_generate_card_id');
  }
  await cardsCol.doc(stub.id).set(fireDoc);
  scheduleCatalogPublish();
  return buildPostcardUpsertResult({
    firestoreDocId: stub.id,
    printId: stub.id,
    oracle_id,
    hcid: String(stub.hcid),
    accepted_order: order.accepted_order,
    collector_number: order.collector_number,
    wasCreate: true,
    imageUrl,
    previous: null,
    isReplacingScryfall,
  });
}

async function rollbackPostcard(body: RollbackBody) {
  if (typeof body.docId !== 'string' || !isValidV4UUID(body.docId.trim())) {
    throw new Error('invalid_body');
  }
  const docRef = cardsCol.doc(body.docId.trim());
  if (body.wasCreate) {
    await docRef.delete();
    scheduleCatalogPublish();
    return;
  }
  if (body.previous && typeof body.previous === 'object') {
    await docRef.set(body.previous);
    scheduleCatalogPublish();
  }
}

const jsonHeaders = (req: HandlerRequest): Record<string, string> => {
  return withCors({ 'Content-Type': 'application/json' }, req);
};

/** POST /api/cards/postcard — mork upserts a sparse accepted card. */
export const postcardHandler = async (
  req: HandlerRequest,
  res: HandlerResponse,
  actionParam: string | null
): Promise<void | undefined> => {
  const headers = jsonHeaders(req);
  Object.entries(headers).forEach(([k, v]) => res.setHeader(k, v));

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Allow', 'POST');
    res.end();
    return;
  }

  if (!requirePostcardAuth(req, res)) return;

  const action = actionParam ?? null;
  let body: PostcardBody | RollbackBody | undefined;

  try {
    body = (await readJsonBody(req, IMAGE_JSON_BODY_LIMIT)) as PostcardBody | RollbackBody;

    if (action === 'rollback') {
      await rollbackPostcard(body as RollbackBody);
      console.log('[postcard] rollback ok', postcardBodyContext(body, action));
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (action) {
      console.warn('[postcard] unknown action', { action });
      res.statusCode = 404;
      res.end(JSON.stringify({ ok: false, reason: 'not_found' }));
      return;
    }

    const result = await upsertPostcard(body as PostcardBody);
    console.log('[postcard] upsert ok', {
      ...postcardBodyContext(body, action),
      docId: result.docId,
      id: result.id,
      oracle_id: result.oracle_id,
      hcid: result.hcid,
      accepted_order: result.accepted_order,
      wasCreate: result.wasCreate,
      replacedScryfallToken: result.isReplacingScryfall,
      imageUrl: result.imageUrl,
    });
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, ...result }));
  } catch (err) {
    respondPostcardError(err, res, postcardBodyContext(body, action));
  }
};
