import { FieldValue, Firestore, type Timestamp } from '@google-cloud/firestore';
import {
  withCors,
  env,
  HandlerRequest,
  HandlerResponse,
  requireDatabaseRoleAuth,
  requireChangesetApproverAuth,
  requireJudgeAuth,
  requireReviewerAuth,
} from './lib';
import { BodyTooLargeError, readJsonBody } from './lib/readJsonBody.ts';
import { recardCardChangeset } from '../lib/cardAudit.ts';
import {
  anyChange,
  cardDocumentChangeErrorMessage,
  Changeset,
  changeIsValid,
  getChangesetDiffRows,
  isCardDocumentChange,
  isChangesetStatus,
  isValidV4UUID,
  normalizeChangeList,
  setDerivedProps,
} from '@hellfall/shared/utils';
import type { HCCard } from '@hellfall/shared/types';
import { cleanParts, updateParts } from '@hellfall/shared/utils';
import {
  applyFromCollection,
  cardsCollection,
  cardToFirestore,
  changesetCollection,
  ensureRelatedPartsResolved,
  fetchRelatedCardsFromCollection,
  firestoreToCard,
  getUpdateObject,
} from '@hellfall/shared/utils/firestore';
import { scheduleCatalogPublish } from '../lib/publishCatalog.ts';
import { mintHcidForNewCard } from './postcard/hcid.ts';

const db = new Firestore({ databaseId: env.FIRESTORE_DATABASE_ID });
const changesetsCol: changesetCollection = db.collection(
  env.FIRESTORE_CHANGESETS_COLLECTION
) as changesetCollection;
const cardsCol: cardsCollection = db.collection(env.FIRESTORE_CARDS_COLLECTION);

function timestampToIso(ts: Timestamp | null | undefined): string | null {
  if (!ts || typeof ts.toDate !== 'function') return null;
  return ts.toDate().toISOString();
}

/** Persist accept resolution so the review "accepted" filter and audit trail keep the doc. */
async function markChangesetAccepted(
  changesetId: string,
  auth: { userId: string; username: string }
): Promise<void> {
  await changesetsCol.doc(changesetId).update({
    status: 'accepted',
    resolvedAt: FieldValue.serverTimestamp(),
    resolvedBy: { userId: auth.userId, username: auth.username },
  });
}

function serializeChangeset(data: Changeset, docId?: string, diff?: Changeset['diff']): Changeset {
  return {
    id: data.id || docId || '',
    cardId: data.cardId,
    status: data.status,
    createdAt: timestampToIso(data.createdAt as Timestamp) as string,
    resolvedAt: timestampToIso(data.resolvedAt as Timestamp),
    submittedBy: data.submittedBy,
    resolvedBy: data.resolvedBy,
    changes: normalizeChangeList(data.changes),
    comment: data.comment,
    ...(diff?.length ? { diff } : {}),
  };
}

async function loadCardForDiff(
  cardId: string,
  cache: Map<string, HCCard.Any | null>
): Promise<HCCard.Any | null> {
  if (cache.has(cardId)) return cache.get(cardId) ?? null;
  const snap = await cardsCol.doc(cardId).get();
  const card = snap.exists && snap.data() ? firestoreToCard(snap.data()!) : null;
  cache.set(cardId, card);
  return card;
}

async function serializeChangesetForApi(
  data: Changeset,
  docId: string | undefined,
  cardCache: Map<string, HCCard.Any | null>
): Promise<Changeset> {
  const changes = normalizeChangeList(data.changes);
  if (changes.length === 0) {
    return serializeChangeset(data, docId);
  }
  const cardDocChange = changes.find(isCardDocumentChange);
  const card = await loadCardForDiff(data.cardId, cardCache);
  if (!card && !cardDocChange) return serializeChangeset(data, docId);
  try {
    return serializeChangeset(data, docId, getChangesetDiffRows(card, data.changes));
  } catch {
    return serializeChangeset(data, docId);
  }
}

function soleCardDocumentChange(changes: unknown):
  | (ReturnType<typeof normalizeChangeList>[number] & {
      location: 'card';
    })
  | null {
  const list = normalizeChangeList(changes);
  if (list.length !== 1 || !isCardDocumentChange(list[0])) return null;
  return list[0];
}

/** Judges may only submit root `rulings` add changes. */
function isRulingsOnlyChanges(changes: unknown): boolean {
  const list = normalizeChangeList(changes);
  if (list.length === 0) return false;
  return list.every(
    change =>
      change.location === 'root' && change.change_type === 'add' && change.prop === 'rulings'
  );
}

/** GET /api/changesets — list changesets, filterable by ?status= and ?cardId= */
async function listChangesets(req: HandlerRequest, res: HandlerResponse): Promise<void> {
  const auth = await requireReviewerAuth(req, res, true);
  const limAuth = await requireDatabaseRoleAuth(req, res, true);
  const judgeAuth = await requireJudgeAuth(req, res, true);
  if (!auth && !limAuth && !judgeAuth) {
    res.statusCode = 403;
    res.end(JSON.stringify({ ok: false, reason: 'missing_role' }));
    return;
  }

  let query = changesetsCol.orderBy('createdAt', 'desc').limit(100);
  const status = req.query?.status;
  if (isChangesetStatus(status)) {
    query = query.where('status', '==', status);
  }
  const cardId = req.query?.cardId;
  if (typeof cardId === 'string' && cardId) {
    query = query.where('cardId', '==', cardId);
  }
  const ownOnlySubmitter = !auth ? limAuth ?? judgeAuth : null;
  if (ownOnlySubmitter) {
    query = query.where('submittedBy.userId', '==', ownOnlySubmitter.userId);
  }

  const snap = await query.get();
  const cardCache = new Map<string, HCCard.Any | null>();
  const items: Changeset[] = await Promise.all(
    snap.docs.map(doc => serializeChangesetForApi(doc.data() as Changeset, doc.id, cardCache))
  );
  res.statusCode = 200;
  res.end(JSON.stringify({ ok: true, changesets: items }));
}

/** POST /api/changesets — submit a new changeset (contributors/admins; judges: rulings only) */
async function createChangeset(req: HandlerRequest, res: HandlerResponse): Promise<void> {
  const contribAuth = await requireDatabaseRoleAuth(req, res, true);
  const judgeAuth = await requireJudgeAuth(req, res, true);
  if (!contribAuth && !judgeAuth) {
    res.statusCode = 403;
    res.end(JSON.stringify({ ok: false, reason: 'missing_role' }));
    return;
  }

  let body: { cardId?: string; changes?: unknown; comment?: string };
  try {
    body = (await readJsonBody(req)) as typeof body;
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

  if (!Array.isArray(body.changes) || body.changes.length === 0) {
    res.statusCode = 400;
    res.end(JSON.stringify({ ok: false, reason: 'invalid_changes' }));
    return;
  }

  if (!contribAuth && judgeAuth && !isRulingsOnlyChanges(body.changes)) {
    res.statusCode = 403;
    res.end(
      JSON.stringify({
        ok: false,
        reason: 'judge_rulings_only',
        detail: 'Judges may only submit rulings changes',
      })
    );
    return;
  }

  const auth = contribAuth ?? judgeAuth!;

  const normalizedIncoming = normalizeChangeList(body.changes);
  const cardLocCount = normalizedIncoming.filter(c => c.location === 'card').length;
  if (cardLocCount > 0 && normalizedIncoming.length !== 1) {
    res.statusCode = 400;
    res.end(
      JSON.stringify({
        ok: false,
        reason: 'invalid_changes',
        detail: 'card add/delete must be the sole change in a changeset',
      })
    );
    return;
  }

  const cardDocChange = soleCardDocumentChange(body.changes);
  let cardId = typeof body.cardId === 'string' ? body.cardId.trim() : '';
  let card: HCCard.Any | null = null;
  let storedChanges = body.changes as anyChange[];

  if (cardDocChange?.change_type === 'add') {
    const payload = cardDocChange.card;
    if (!payload) {
      res.statusCode = 400;
      res.end(JSON.stringify({ ok: false, reason: 'invalid_changes' }));
      return;
    }
    cardId = cardId || payload.id;
    if (!cardId || !isValidV4UUID(cardId) || cardId.length > 200 || payload.id !== cardId) {
      res.statusCode = 400;
      res.end(JSON.stringify({ ok: false, reason: 'invalid_card_id' }));
      return;
    }
    const existing = await cardsCol.doc(cardId).get();
    if (existing.exists) {
      res.statusCode = 409;
      res.end(JSON.stringify({ ok: false, reason: 'card_already_exists' }));
      return;
    }
    const err = cardDocumentChangeErrorMessage(null, cardDocChange);
    if (err) {
      res.statusCode = 400;
      res.end(JSON.stringify({ ok: false, reason: 'invalid_changes', detail: err }));
      return;
    }

    // Write a full but catalog-hidden card now; accept only flips visibility to live.
    const pendingCard = structuredClone(payload);
    pendingCard.visibility = 'pending';
    if (!String(pendingCard.hcid ?? '').trim()) {
      pendingCard.hcid = await mintHcidForNewCard(
        cardsCol,
        pendingCard.kind,
        pendingCard.name ?? ''
      );
    }
    setDerivedProps(pendingCard, ['not-transcribed']);
    await cardsCol.doc(cardId).set({
      ...cardToFirestore(pendingCard),
      last_modified: FieldValue.serverTimestamp(),
    });
    storedChanges = [{ ...cardDocChange, card: pendingCard }];
    card = pendingCard;
  } else {
    if (!cardId || !isValidV4UUID(cardId) || cardId.length > 200) {
      res.statusCode = 400;
      res.end(JSON.stringify({ ok: false, reason: 'invalid_card_id' }));
      return;
    }
    const cardSnap = await cardsCol.doc(cardId).get();
    if (!cardSnap.exists) {
      res.statusCode = 404;
      res.end(JSON.stringify({ ok: false, reason: 'card not found' }));
      return;
    }
    card = firestoreToCard(cardSnap.data()!);
    if (card.kind == 'scryfall') {
      res.statusCode = 400;
      res.end(JSON.stringify({ ok: false, reason: 'no_modifying_scryfall' }));
      return;
    }
    try {
      if (cardDocChange) {
        const err = cardDocumentChangeErrorMessage(card, cardDocChange);
        if (err) {
          res.statusCode = 400;
          res.end(JSON.stringify({ ok: false, reason: 'invalid_changes', detail: err }));
          return;
        }
      } else if ((body.changes as anyChange[]).some(change => !changeIsValid(card!, change))) {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, reason: 'invalid_changes' }));
        return;
      }
    } catch {
      res.statusCode = 400;
      res.end(JSON.stringify({ ok: false, reason: 'invalid_changes' }));
      return;
    }
  }

  const id = crypto.randomUUID();
  await changesetsCol.doc(id).set({
    id,
    cardId,
    status: 'pending',
    createdAt: FieldValue.serverTimestamp(),
    resolvedAt: null,
    submittedBy: { userId: auth.userId, username: auth.username },
    resolvedBy: null,
    changes: storedChanges,
    comment: typeof body.comment === 'string' ? body.comment.trim() || null : null,
  });

  const snap = await changesetsCol.doc(id).get();
  res.statusCode = 201;
  res.end(
    JSON.stringify({
      ok: true,
      changeset: serializeChangeset(snap.data() as Changeset, id),
    })
  );
}

/** GET /api/changesets/:id — get single changeset */
async function getChangeset(
  req: HandlerRequest,
  res: HandlerResponse,
  changesetId: string
): Promise<void> {
  const auth = await requireReviewerAuth(req, res);
  if (!auth) {
    return;
  }

  const snap = await changesetsCol.doc(changesetId).get();
  if (!snap.exists) {
    res.statusCode = 404;
    res.end(JSON.stringify({ ok: false, reason: 'not_found' }));
    return;
  }

  res.statusCode = 200;
  res.end(
    JSON.stringify({
      ok: true,
      changeset: await serializeChangesetForApi(snap.data() as Changeset, changesetId, new Map()),
    })
  );
}

/** Apply tag changes using the merge helpers so baseTags/added/removed/tags stay consistent. */
// function applyTagChanges(
//   cardData: Record<string, unknown>,
//   afterTags: unknown
// ): Record<string, unknown> {
//   const newTagsList = normalizeTagList(afterTags);
//   const currentState = resolveTagState(cardData);
//   const baseTags = currentState.baseTags;
//   const baseSet = new Set(baseTags);

//   const added: string[] = [];
//   const removed: string[] = [];
//   for (const t of newTagsList) {
//     if (!baseSet.has(t)) added.push(t);
//   }
//   for (const t of baseTags) {
//     if (!newTagsList.includes(t)) removed.push(t);
//   }
//   const overrides: CardTagOverrides = { added, removed };
//   const tags = dedupeOrdered(mergeTags(baseTags, overrides));

//   return {
//     ...cardData,
//     ...tagFieldsForWrite({ baseTags, added, removed, tags }),
//   };
// }

async function acceptCardDocumentChangeset(
  cs: Changeset,
  changesetId: string,
  auth: { userId: string; username: string },
  res: HandlerResponse
): Promise<void> {
  const cardDocChange = soleCardDocumentChange(cs.changes);
  if (!cardDocChange) {
    res.statusCode = 400;
    res.end(JSON.stringify({ ok: false, reason: 'invalid_changes_format' }));
    return;
  }

  const cardRef = cardsCol.doc(cs.cardId);

  if (cardDocChange.change_type === 'add') {
    const payload = cardDocChange.card;
    if (payload && payload.id !== cs.cardId) {
      res.statusCode = 400;
      res.end(JSON.stringify({ ok: false, reason: 'invalid_changes' }));
      return;
    }
    const existing = await cardRef.get();
    let newCard: HCCard.Any;
    if (existing.exists) {
      newCard = firestoreToCard(existing.data()!);
      if (newCard.visibility !== 'pending') {
        res.statusCode = 409;
        res.end(JSON.stringify({ ok: false, reason: 'card_already_exists' }));
        return;
      }
    } else if (payload) {
      // Legacy pending add changeset without a hidden doc — create then unhide.
      newCard = structuredClone(payload);
      if (!String(newCard.hcid ?? '').trim()) {
        newCard.hcid = await mintHcidForNewCard(cardsCol, newCard.kind, newCard.name ?? '');
      }
    } else {
      res.statusCode = 404;
      res.end(JSON.stringify({ ok: false, reason: 'card not found' }));
      return;
    }

    newCard.visibility = 'live';
    setDerivedProps(newCard, ['not-transcribed']);

    const relatedMap = await fetchRelatedCardsFromCollection(newCard, cardsCol);
    await ensureRelatedPartsResolved(newCard, relatedMap, cardsCol);
    updateParts(newCard, relatedMap, { bidirectionalTokens: true });
    cleanParts(newCard, relatedMap);

    await cardRef.set({
      ...cardToFirestore(newCard),
      last_modified: FieldValue.serverTimestamp(),
    });
    await Promise.all(
      relatedMap
        .cards()
        .filter(related => related.id !== newCard.id)
        .map(related =>
          cardsCol.doc(related.id).set({
            ...cardToFirestore(related),
            last_modified: FieldValue.serverTimestamp(),
          })
        )
    );
  } else {
    const fire = (await cardRef.get()).data();
    const card = fire ? firestoreToCard(fire) : null;
    if (!card) {
      res.statusCode = 404;
      res.end(JSON.stringify({ ok: false, reason: 'card not found' }));
      return;
    }
    if (card.kind === 'scryfall') {
      res.statusCode = 400;
      res.end(JSON.stringify({ ok: false, reason: 'no_modifying_scryfall' }));
      return;
    }

    // Audit before delete so the entry is written while the card doc still exists.
    await recardCardChangeset({
      cardId: cs.cardId,
      action: 'changeset_accept',
      field: null,
      tag: null,
      user: { userId: auth.userId, username: auth.username },
      changes: { before: { changesetId, submittedBy: cs.submittedBy }, after: cs.changes },
    });

    const relatedMap = await fetchRelatedCardsFromCollection(card, cardsCol);
    await Promise.all(
      relatedMap
        .cards()
        .filter(related => related.id !== card.id)
        .map(async related => {
        if (!related.all_parts?.length) return;
        const nextParts = related.all_parts.filter(part => part.id !== card.id);
        if (nextParts.length === related.all_parts.length) return;
        if (nextParts.length) {
          related.all_parts = nextParts;
        } else {
          delete related.all_parts;
        }
        await cardsCol.doc(related.id).set({
          ...cardToFirestore(related),
          last_modified: FieldValue.serverTimestamp(),
        });
      })
    );

    const pendingForCard = await changesetsCol
      .where('cardId', '==', cs.cardId)
      .where('status', '==', 'pending')
      .get();
    await Promise.all(
      pendingForCard.docs
        .filter(doc => doc.id !== changesetId)
        .map(doc =>
          doc.ref.update({
            status: 'rejected',
            resolvedAt: FieldValue.serverTimestamp(),
            resolvedBy: { userId: auth.userId, username: auth.username },
            rejectReason: 'card_deleted',
          })
        )
    );

    await cardRef.delete();
    await markChangesetAccepted(changesetId, auth);
    scheduleCatalogPublish();
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, status: 'accepted' }));
    return;
  }

  await recardCardChangeset({
    cardId: cs.cardId,
    action: 'changeset_accept',
    field: null,
    tag: null,
    user: { userId: auth.userId, username: auth.username },
    changes: { before: { changesetId, submittedBy: cs.submittedBy }, after: cs.changes },
  });

  await markChangesetAccepted(changesetId, auth);
  scheduleCatalogPublish();
  res.statusCode = 200;
  res.end(JSON.stringify({ ok: true, status: 'accepted' }));
}

/** POST /api/changesets/:id/accept — admin accepts changeset */
async function acceptChangeset(
  req: HandlerRequest,
  res: HandlerResponse,
  changesetId: string
): Promise<void> {
  const auth = await requireChangesetApproverAuth(req, res);
  if (!auth) return;

  const csSnap = await changesetsCol.doc(changesetId).get();
  if (!csSnap.exists) {
    res.statusCode = 404;
    res.end(JSON.stringify({ ok: false, reason: 'not_found' }));
    return;
  }

  const cs = csSnap.data() as Changeset;
  if (cs.status !== 'pending') {
    res.statusCode = 409;
    res.end(JSON.stringify({ ok: false, reason: 'already_resolved', status: cs.status }));
    return;
  }

  if (!Array.isArray(cs.changes)) {
    res.statusCode = 400;
    res.end(JSON.stringify({ ok: false, reason: 'invalid_changes_format' }));
    return;
  }

  if (soleCardDocumentChange(cs.changes)) {
    return acceptCardDocumentChangeset(cs, changesetId, auth, res);
  }

  const cardRef = cardsCol.doc(cs.cardId);
  const fire = (await cardRef.get()).data();
  const card = firestoreToCard(fire!);
  const newCard = structuredClone(card);
  await applyFromCollection(newCard, cs.changes, cardsCol);
  const update = getUpdateObject(fire!, cardToFirestore(newCard));
  update.last_modified = FieldValue.serverTimestamp();
  await cardRef.update(update);

  await recardCardChangeset({
    cardId: cs.cardId,
    action: 'changeset_accept',
    field: null,
    tag: null,
    user: { userId: auth.userId, username: auth.username },
    changes: { before: { changesetId, submittedBy: cs.submittedBy }, after: cs.changes },
  });

  await markChangesetAccepted(changesetId, auth);
  scheduleCatalogPublish();

  res.statusCode = 200;
  res.end(JSON.stringify({ ok: true, status: 'accepted' }));
}

/** POST /api/changesets/:id/reject — admin rejects changeset */
async function rejectChangeset(
  req: HandlerRequest,
  res: HandlerResponse,
  changesetId: string
): Promise<void> {
  const auth = await requireChangesetApproverAuth(req, res, true);
  const limAuth = await requireDatabaseRoleAuth(req, res);
  if (!auth && !limAuth) return;

  const csSnap = await changesetsCol.doc(changesetId).get();
  if (!csSnap.exists) {
    res.statusCode = 404;
    res.end(JSON.stringify({ ok: false, reason: 'not_found' }));
    return;
  }

  const cs = csSnap.data() as Changeset;
  if (cs.status !== 'pending') {
    res.statusCode = 409;
    res.end(JSON.stringify({ ok: false, reason: 'already_resolved', status: cs.status }));
    return;
  }

  if (!auth && cs.submittedBy.userId != limAuth?.userId) {
    res.statusCode = 401;
    res.end(JSON.stringify({ ok: false, reason: 'non_admins_can_only_cancel_own_changes' }));
    return;
  }

  let body: { reason?: string } = {};
  try {
    body = (await readJsonBody(req)) as typeof body;
  } catch {
    // no body is fine
  }

  await changesetsCol.doc(changesetId).update({
    status: 'rejected',
    resolvedAt: FieldValue.serverTimestamp(),
    resolvedBy: {
      userId: auth?.userId ?? limAuth!.userId,
      username: auth?.username ?? limAuth!.username,
    },
    rejectReason: typeof body.reason === 'string' ? body.reason.trim() || null : null,
  });

  const rejectedCardDoc = soleCardDocumentChange(cs.changes);
  if (rejectedCardDoc?.change_type === 'add') {
    const pendingSnap = await cardsCol.doc(cs.cardId).get();
    if (pendingSnap.exists) {
      const pendingCard = firestoreToCard(pendingSnap.data()!);
      if (pendingCard.visibility === 'pending') {
        await cardsCol.doc(cs.cardId).delete();
      }
    }
  }

  await recardCardChangeset({
    cardId: cs.cardId,
    action: 'changeset_reject',
    field: null,
    tag: null,
    user: {
      userId: auth?.userId ?? limAuth!.userId,
      username: auth?.username ?? limAuth!.username,
    },
    changes: { before: { changesetId, submittedBy: cs.submittedBy }, after: cs.changes },
  });

  res.statusCode = 200;
  res.end(JSON.stringify({ ok: true, status: 'rejected' }));
}

/** Main router for /api/changesets paths. */
export async function changesetsHandler(
  req: HandlerRequest,
  res: HandlerResponse,
  changesetId: string | null,
  action: string | null
): Promise<void> {
  const headers = withCors({ 'Content-Type': 'application/json' }, req);
  Object.entries(headers).forEach(([k, v]) => res.setHeader(k, v));

  try {
    if (!changesetId && !action) {
      if (req.method === 'GET') return listChangesets(req, res);
      if (req.method === 'POST') return createChangeset(req, res);
      res.statusCode = 405;
      res.setHeader('Allow', 'GET, POST, OPTIONS');
      res.end();
      return;
    }

    if (changesetId && !action) {
      if (req.method === 'GET') return getChangeset(req, res, changesetId);
      res.statusCode = 405;
      res.setHeader('Allow', 'GET, OPTIONS');
      res.end();
      return;
    }

    if (changesetId && action === 'accept' && req.method === 'POST') {
      return acceptChangeset(req, res, changesetId);
    }

    if (changesetId && action === 'reject' && req.method === 'POST') {
      return rejectChangeset(req, res, changesetId);
    }

    res.statusCode = 404;
    res.end(JSON.stringify({ ok: false, reason: 'not_found' }));
  } catch (err) {
    console.error('changesetsHandler', err);
    if (res.writableEnded) return;
    res.statusCode = 500;
    res.end(JSON.stringify({ ok: false, reason: 'server_error' }));
  }
}
