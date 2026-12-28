import { FieldValue, Firestore, Timestamp, type QuerySnapshot } from '@google-cloud/firestore';
import {
  FRONT_PAGE_CARD_COUNT,
  FRONT_PAGE_THEME_MAX_LEN,
  type FrontPageCardPreview,
  type FrontPageConfig,
  type FrontPageStatus,
  isValidV4UUID,
} from '@hellfall/shared/utils';
import { cardMap } from './cardMap.ts';
import { withCors } from './lib/cors.ts';
import { env } from './lib/env.ts';
import { BodyTooLargeError, readJsonBody } from './lib/readJsonBody.ts';
import { requireAdminAuth } from './lib/requireAdminAuth.ts';
import { requireGuildMemberAuth } from './lib/requireGuildMemberAuth.ts';
import type { HandlerRequest, HandlerResponse } from './lib/types.ts';

const db = new Firestore({ databaseId: env.FIRESTORE_DATABASE_ID });
const frontPagesCol = db.collection(env.FIRESTORE_FRONTPAGES_COLLECTION);

type FrontPageDoc = {
  id: string;
  userId: string;
  username: string;
  theme: string;
  cardIds: string[];
  status: FrontPageStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  shownOn: string | null;
};

function todayInLosAngeles(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date(0).toISOString();
}

function frontPageCardImage(card: {
  image?: string;
  layout?: string;
  card_faces?: Array<{ image?: string }>;
}): string {
  if (card.layout === 'meld_part' && card.card_faces?.[0]?.image) {
    return card.card_faces[0].image;
  }
  return card.image ?? '';
}

function previewCards(cardIds: string[]): FrontPageCardPreview[] {
  return cardIds.map(cardId => {
    const card = cardMap.get(cardId);
    if (!card) {
      return { id: cardId, hcid: cardId, name: 'Unknown card', image: '' };
    }
    return {
      id: card.id,
      hcid: card.hcid,
      name: card.name,
      image: frontPageCardImage(card),
    };
  });
}

function serializeFrontPage(data: FrontPageDoc, id: string): FrontPageConfig {
  const cardIds = Array.isArray(data.cardIds) ? data.cardIds : [];
  return {
    id,
    userId: data.userId,
    username: data.username,
    theme: data.theme,
    cardIds,
    cards: previewCards(cardIds),
    status: data.status,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
    shownOn: data.shownOn ?? null,
  };
}

function parseThemeAndCards(
  body: unknown
): { ok: true; theme: string; cardIds: string[] } | { ok: false; reason: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, reason: 'invalid_body' };
  }
  const themeRaw = (body as { theme?: unknown }).theme;
  const cardIdsRaw = (body as { cardIds?: unknown }).cardIds;
  if (typeof themeRaw !== 'string') {
    return { ok: false, reason: 'invalid_theme' };
  }
  const theme = themeRaw.trim();
  if (!theme || theme.length > FRONT_PAGE_THEME_MAX_LEN) {
    return { ok: false, reason: 'invalid_theme' };
  }
  if (!Array.isArray(cardIdsRaw) || cardIdsRaw.length !== FRONT_PAGE_CARD_COUNT) {
    return { ok: false, reason: 'invalid_card_ids' };
  }
  const cardIds: string[] = [];
  const seen = new Set<string>();
  for (const id of cardIdsRaw) {
    if (typeof id !== 'string' || !isValidV4UUID(id)) {
      return { ok: false, reason: 'invalid_card_ids' };
    }
    if (seen.has(id)) {
      return { ok: false, reason: 'duplicate_card_ids' };
    }
    if (!cardMap.get(id)) {
      return { ok: false, reason: 'unknown_card_ids' };
    }
    seen.add(id);
    cardIds.push(id);
  }
  return { ok: true, theme, cardIds };
}

/** Lazy-promote oldest queued config for today's LA date if none shown yet. */
async function ensureTodayFrontPage(): Promise<FrontPageConfig | null> {
  const today = todayInLosAngeles();

  return db.runTransaction(async tx => {
    const shownSnap = await tx.get(
      frontPagesCol.where('status', '==', 'shown').where('shownOn', '==', today).limit(1)
    );
    if (!shownSnap.empty) {
      const doc = shownSnap.docs[0];
      return serializeFrontPage(doc.data() as FrontPageDoc, doc.id);
    }

    const queuedSnap = await tx.get(
      frontPagesCol.where('status', '==', 'queued').orderBy('createdAt', 'asc').limit(1)
    );
    if (queuedSnap.empty) {
      return null;
    }

    const doc = queuedSnap.docs[0];
    const data = doc.data() as FrontPageDoc;
    tx.update(doc.ref, {
      status: 'shown',
      shownOn: today,
      updatedAt: FieldValue.serverTimestamp(),
    });
    return serializeFrontPage({ ...data, status: 'shown', shownOn: today }, doc.id);
  });
}

async function getToday(req: HandlerRequest, res: HandlerResponse): Promise<void> {
  const frontPage = await ensureTodayFrontPage();
  res.statusCode = 200;
  res.end(
    JSON.stringify({
      ok: true,
      date: todayInLosAngeles(),
      frontPage,
    })
  );
}

async function getArchive(req: HandlerRequest, res: HandlerResponse): Promise<void> {
  const params = req.query ?? {};
  const limitRaw = typeof params.limit === 'string' ? Number(params.limit) : 30;
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(1, Math.floor(limitRaw)), 100) : 30;
  const before = typeof params.before === 'string' ? params.before.trim() : '';

  let fsQuery = frontPagesCol
    .where('status', '==', 'shown')
    .orderBy('shownOn', 'desc')
    .limit(limit);

  if (before && /^\d{4}-\d{2}-\d{2}$/.test(before)) {
    fsQuery = frontPagesCol
      .where('status', '==', 'shown')
      .where('shownOn', '<', before)
      .orderBy('shownOn', 'desc')
      .limit(limit);
  }

  const snap = await fsQuery.get();
  const items = snap.docs.map(doc => serializeFrontPage(doc.data() as FrontPageDoc, doc.id));
  res.statusCode = 200;
  res.end(JSON.stringify({ ok: true, frontPages: items }));
}

async function getMine(req: HandlerRequest, res: HandlerResponse): Promise<void> {
  const auth = await requireGuildMemberAuth(req, res);
  if (!auth) return;

  const snap = await frontPagesCol
    .where('userId', '==', auth.userId)
    .where('status', '==', 'queued')
    .limit(1)
    .get();

  const queued = snap.empty
    ? null
    : serializeFrontPage(snap.docs[0].data() as FrontPageDoc, snap.docs[0].id);

  res.statusCode = 200;
  res.end(
    JSON.stringify({
      ok: true,
      queued,
      canSubmit: true,
    })
  );
}

async function putMine(req: HandlerRequest, res: HandlerResponse): Promise<void> {
  const auth = await requireGuildMemberAuth(req, res);
  if (!auth) return;

  let body: unknown;
  try {
    body = await readJsonBody(req);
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

  const parsed = parseThemeAndCards(body);
  if (!parsed.ok) {
    res.statusCode = 400;
    res.end(JSON.stringify({ ok: false, reason: parsed.reason }));
    return;
  }

  const existing = await frontPagesCol
    .where('userId', '==', auth.userId)
    .where('status', '==', 'queued')
    .limit(5)
    .get();

  const now = FieldValue.serverTimestamp();

  if (!existing.empty) {
    const keep = existing.docs[0];
    const batch = db.batch();
    batch.update(keep.ref, {
      theme: parsed.theme,
      cardIds: parsed.cardIds,
      username: auth.username,
      updatedAt: now,
    });
    for (const extra of existing.docs.slice(1)) {
      batch.delete(extra.ref);
    }
    await batch.commit();
    const snap = await keep.ref.get();
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        frontPage: serializeFrontPage(snap.data() as FrontPageDoc, snap.id),
      })
    );
    return;
  }

  const id = crypto.randomUUID();
  await frontPagesCol.doc(id).set({
    id,
    userId: auth.userId,
    username: auth.username,
    theme: parsed.theme,
    cardIds: parsed.cardIds,
    status: 'queued',
    createdAt: now,
    updatedAt: now,
    shownOn: null,
  });
  const snap = await frontPagesCol.doc(id).get();
  res.statusCode = 201;
  res.end(
    JSON.stringify({
      ok: true,
      frontPage: serializeFrontPage(snap.data() as FrontPageDoc, id),
    })
  );
}

async function deleteMine(req: HandlerRequest, res: HandlerResponse): Promise<void> {
  const auth = await requireGuildMemberAuth(req, res);
  if (!auth) return;

  const snap = await frontPagesCol
    .where('userId', '==', auth.userId)
    .where('status', '==', 'queued')
    .get();

  if (!snap.empty) {
    const batch = db.batch();
    for (const doc of snap.docs) batch.delete(doc.ref);
    await batch.commit();
  }

  res.statusCode = 200;
  res.end(JSON.stringify({ ok: true }));
}

async function adminList(req: HandlerRequest, res: HandlerResponse): Promise<void> {
  const auth = await requireAdminAuth(req, res);
  if (!auth) return;

  const [queuedSnap, shownSnap, removedSnap] = await Promise.all([
    frontPagesCol.where('status', '==', 'queued').orderBy('createdAt', 'asc').limit(100).get(),
    frontPagesCol.where('status', '==', 'shown').orderBy('shownOn', 'desc').limit(50).get(),
    frontPagesCol.where('status', '==', 'removed').orderBy('updatedAt', 'desc').limit(50).get(),
  ]);

  const mapDocs = (snap: QuerySnapshot) =>
    snap.docs.map(doc => serializeFrontPage(doc.data() as FrontPageDoc, doc.id));

  res.statusCode = 200;
  res.end(
    JSON.stringify({
      ok: true,
      queued: mapDocs(queuedSnap),
      shown: mapDocs(shownSnap),
      removed: mapDocs(removedSnap),
    })
  );
}

async function adminRemove(req: HandlerRequest, res: HandlerResponse, id: string): Promise<void> {
  const auth = await requireAdminAuth(req, res);
  if (!auth) return;

  if (!id || !isValidV4UUID(id)) {
    res.statusCode = 400;
    res.end(JSON.stringify({ ok: false, reason: 'invalid_id' }));
    return;
  }

  const ref = frontPagesCol.doc(id);
  const snap = await ref.get();
  if (!snap.exists) {
    res.statusCode = 404;
    res.end(JSON.stringify({ ok: false, reason: 'not_found' }));
    return;
  }

  await ref.update({
    status: 'removed',
    updatedAt: FieldValue.serverTimestamp(),
  });
  const updated = await ref.get();
  res.statusCode = 200;
  res.end(
    JSON.stringify({
      ok: true,
      frontPage: serializeFrontPage(updated.data() as FrontPageDoc, id),
    })
  );
}

export async function frontPagesHandler(
  req: HandlerRequest,
  res: HandlerResponse,
  restPath: string
): Promise<void> {
  const headers = withCors({ 'Content-Type': 'application/json' }, req);
  Object.entries(headers).forEach(([k, v]) => res.setHeader(k, v));

  const parts = restPath.split('/').filter(Boolean);

  try {
    if (parts.length === 1 && parts[0] === 'today') {
      if (req.method === 'GET') return getToday(req, res);
      res.statusCode = 405;
      res.setHeader('Allow', 'GET, OPTIONS');
      res.end();
      return;
    }

    if (parts.length === 1 && parts[0] === 'archive') {
      if (req.method === 'GET') return getArchive(req, res);
      res.statusCode = 405;
      res.setHeader('Allow', 'GET, OPTIONS');
      res.end();
      return;
    }

    if (parts.length === 1 && parts[0] === 'mine') {
      if (req.method === 'GET') return getMine(req, res);
      if (req.method === 'PUT') return putMine(req, res);
      if (req.method === 'DELETE') return deleteMine(req, res);
      res.statusCode = 405;
      res.setHeader('Allow', 'GET, PUT, DELETE, OPTIONS');
      res.end();
      return;
    }

    if (parts.length === 1 && parts[0] === 'admin') {
      if (req.method === 'GET') return adminList(req, res);
      res.statusCode = 405;
      res.setHeader('Allow', 'GET, OPTIONS');
      res.end();
      return;
    }

    if (parts.length === 3 && parts[0] === 'admin' && parts[2] === 'remove') {
      if (req.method === 'POST') return adminRemove(req, res, parts[1]);
      res.statusCode = 405;
      res.setHeader('Allow', 'POST, OPTIONS');
      res.end();
      return;
    }

    res.statusCode = 404;
    res.end(JSON.stringify({ ok: false, reason: 'not_found' }));
  } catch (err) {
    console.error('frontpage handler error', err);
    res.statusCode = 500;
    res.end(JSON.stringify({ ok: false, reason: 'server_error' }));
  }
}
