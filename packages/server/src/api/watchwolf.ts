import { timingSafeEqual } from 'node:crypto';
import { Firestore } from '@google-cloud/firestore';
import { withCors, HandlerRequest, HandlerResponse, env } from './lib';
import { BodyTooLargeError, readJsonBody } from './lib/readJsonBody.ts';

const db = new Firestore({ databaseId: 'watch-wolf-war' });
const docRef = db.collection('cards');

/** Card doc ids in this game are short opaque strings; reject path-like / huge values. */
function isValidWatchwolfId(id: unknown): id is string {
  return typeof id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(id);
}

function bearerToken(req: HandlerRequest): string | null {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  return token || null;
}

function tokensMatch(expected: string, provided: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(provided);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function requireWatchwolfWriteAuth(req: HandlerRequest, res: HandlerResponse): boolean {
  const expected = env.WATCHWOLF_API_KEY;
  if (!expected) {
    res.statusCode = 503;
    res.end(JSON.stringify({ error: 'watchwolf_writes_disabled' }));
    return false;
  }
  const token = bearerToken(req);
  if (!token) {
    res.statusCode = 401;
    res.end(JSON.stringify({ error: 'missing_bearer' }));
    return false;
  }
  if (!tokensMatch(expected, token)) {
    res.statusCode = 403;
    res.end(JSON.stringify({ error: 'invalid_bearer' }));
    return false;
  }
  return true;
}

export const watchwolfHandler = async (
  req: HandlerRequest,
  res: HandlerResponse
): Promise<void> => {
  const headers = withCors({ 'Content-Type': 'application/json' }, req);
  Object.assign(headers, { 'Cache-Control': 'public, max-age=86400' });
  Object.entries(headers).forEach(([k, v]) => res.setHeader(k, v));

  if (req.method === 'GET') {
    const snapshot = await docRef.get();
    const data = snapshot.docs.map(d => d.data());
    res.statusCode = 200;
    res.end(JSON.stringify({ data }));
    return;
  }

  if (req.method === 'POST') {
    if (!requireWatchwolfWriteAuth(req, res)) return;

    let body: { WinId?: string; LoseId?: string };
    try {
      body = (await readJsonBody(req)) as { WinId?: string; LoseId?: string };
    } catch (err) {
      if (err instanceof BodyTooLargeError) {
        res.statusCode = 413;
        res.end(JSON.stringify({ error: 'body_too_large' }));
        return;
      }
      res.statusCode = 400;
      res.end(JSON.stringify({ error: 'invalid_json' }));
      return;
    }

    const winId = body.WinId;
    const loseId = body.LoseId;

    if (!isValidWatchwolfId(winId) || !isValidWatchwolfId(loseId)) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: 'WinId and LoseId required' }));
      return;
    }

    if (winId === loseId) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: 'WinId and LoseId must differ' }));
      return;
    }

    const [winSnap, loseSnap] = await Promise.all([
      docRef.doc(winId).get(),
      docRef.doc(loseId).get(),
    ]);
    const winResult = winSnap.data();
    const loseResult = loseSnap.data();

    await Promise.all([
      docRef.doc(winId).set({
        Id: winId,
        Wins: (winResult?.Wins ?? 0) + 1,
        Matches: (winResult?.Matches ?? 0) + 1,
      }),
      docRef.doc(loseId).set({
        Id: loseId,
        Wins: loseResult?.Wins ?? 0,
        Matches: (loseResult?.Matches ?? 0) + 1,
      }),
    ]);

    res.statusCode = 200;
    res.end(JSON.stringify({ winId, loseId }));
    return;
  }

  res.statusCode = 405;
  res.setHeader('Allow', 'GET, POST');
  res.end();
};
