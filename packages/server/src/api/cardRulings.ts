import { FieldValue, Firestore } from '@google-cloud/firestore';
import {
  withCors,
  env,
  HandlerRequest,
  HandlerResponse,
  requireDatabaseRoleAuth,
  requireJudgeAuth,
  requirePostcardAuth,
} from './lib';
import { BodyTooLargeError, readJsonBody } from './lib/readJsonBody.ts';
import { createRootChange } from '@hellfall/shared/utils';
import {
  cardsCollection,
  changesetCollection,
  firestoreCard,
} from '@hellfall/shared/utils/firestore';

const db = new Firestore({ databaseId: env.FIRESTORE_DATABASE_ID });
const cardsCol: cardsCollection = db.collection(env.FIRESTORE_CARDS_COLLECTION);
const changesetsCol: changesetCollection = db.collection(
  env.FIRESTORE_CHANGESETS_COLLECTION
) as changesetCollection;

type RulingsAuthUser = { userId: string; username: string };

function bearerPresent(req: HandlerRequest): boolean {
  const auth = req.headers.authorization;
  return Boolean(auth?.startsWith('Bearer ') && auth.slice(7).trim());
}

function utcDateStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Append one judgement line the way mork `!judgement` formats sheet rulings. */
export function appendRulingLine(
  current: string,
  text: string,
  author: string,
  date = utcDateStamp()
): string {
  const line = `${text.trim()}- ${author.trim()} ${date}`;
  const existing = (current ?? '').trimEnd();
  return existing ? `${existing}\n${line}` : line;
}

/**
 * Bearer (mork postcard key) or Discord session with contributor/judge role.
 * Bearer requires body.author; optional body.submittedBy.
 */
async function requireRulingsAuth(
  req: HandlerRequest,
  res: HandlerResponse,
  body: {
    author?: string;
    submittedBy?: { userId?: string; username?: string };
  }
): Promise<RulingsAuthUser | null> {
  if (bearerPresent(req)) {
    if (!requirePostcardAuth(req, res)) return null;
    const author = (body.author != null ? String(body.author) : '').trim();
    if (!author) {
      res.statusCode = 400;
      res.end(JSON.stringify({ ok: false, reason: 'author_required' }));
      return null;
    }
    const userId =
      (body.submittedBy?.userId != null ? String(body.submittedBy.userId) : '').trim() || 'mork';
    const username =
      (body.submittedBy?.username != null ? String(body.submittedBy.username) : '').trim() ||
      author;
    return { userId, username };
  }

  const contrib = await requireDatabaseRoleAuth(req, res, true);
  if (contrib) return { userId: contrib.userId, username: contrib.username };
  const judge = await requireJudgeAuth(req, res, true);
  if (judge) return { userId: judge.userId, username: judge.username };

  res.statusCode = 403;
  res.end(JSON.stringify({ ok: false, reason: 'missing_role' }));
  return null;
}

export const cardRulingsHandler = async (
  req: HandlerRequest,
  res: HandlerResponse,
  cardId: string
): Promise<void> => {
  const headers = withCors({ 'Content-Type': 'application/json' }, req);
  Object.entries(headers).forEach(([k, v]) => res.setHeader(k, v));

  try {
    if (!cardId || cardId.length > 200) {
      res.statusCode = 400;
      res.end(JSON.stringify({ ok: false, reason: 'invalid_card_id' }));
      return;
    }

    const docRef = cardsCol.doc(cardId);

    if (req.method === 'GET') {
      const snap = await docRef.get();
      const card = (snap.data() ?? {}) as firestoreCard;
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, rulings: card.rulings ?? '' }));
      return;
    }

    if (req.method === 'POST') {
      let reqBody: {
        text?: string;
        author?: string;
        submittedBy?: { userId?: string; username?: string };
      };
      try {
        reqBody = (await readJsonBody(req)) as typeof reqBody;
      } catch (err) {
        if (err instanceof BodyTooLargeError) {
          res.statusCode = 413;
          res.end(JSON.stringify({ ok: false, reason: 'body_too_large' }));
          return;
        }
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, reason: 'invalid_json' }));
        return;
      }

      const auth = await requireRulingsAuth(req, res, reqBody);
      if (!auth) return;

      const text = (reqBody.text != null ? String(reqBody.text) : '').trim();
      if (!text) {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, reason: 'text_required' }));
        return;
      }

      const snap = await docRef.get();
      if (!snap.exists) {
        res.statusCode = 404;
        res.end(JSON.stringify({ ok: false, reason: 'card_not_found' }));
        return;
      }
      const card = snap.data() as firestoreCard;
      if (card.kind === 'scryfall') {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, reason: 'no_modifying_scryfall' }));
        return;
      }

      const author = bearerPresent(req) ? String(reqBody.author).trim() : auth.username;
      const next = appendRulingLine(card.rulings ?? '', text, author);
      const changes = [createRootChange('add', 'rulings', next)];

      const id = crypto.randomUUID();
      await changesetsCol.doc(id).set({
        id,
        cardId,
        status: 'pending',
        createdAt: FieldValue.serverTimestamp(),
        resolvedAt: null,
        submittedBy: { userId: auth.userId, username: auth.username },
        resolvedBy: null,
        changes,
        comment: 'Appended ruling',
      });

      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, rulings: next, changesetId: id }));
      return;
    }

    res.statusCode = 405;
    res.setHeader('Allow', 'GET, POST, OPTIONS');
    res.end();
  } catch (err) {
    console.error('cardRulingsHandler', err);
    if (res.writableEnded) return;
    res.statusCode = 500;
    res.end(JSON.stringify({ ok: false, reason: 'server_error' }));
  }
};
