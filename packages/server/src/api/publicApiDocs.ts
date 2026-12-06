import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { withCors, type HandlerRequest, type HandlerResponse } from './lib';

/** Canonical public API host (document + prefer after DNS cutover). */
export const PUBLIC_API_BASE = 'https://api.hellfall.skeleton.club';

/** Current production alias until api.hellfall.skeleton.club is mapped. */
export const LEGACY_API_BASE = 'https://api.skeleton.club';

/**
 * Embedded fallback so Cloud Run's single-file bundle still serves /docs
 * when the repo markdown file is not on disk.
 */
const EMBEDDED_API_DOCS = `# Hellfall Public API

**Base URL (canonical):** ${PUBLIC_API_BASE}

**Legacy alias:** ${LEGACY_API_BASE}

Public, unauthenticated catalog APIs for Hellscube. Full reference:
https://github.com/bones-bones/hellfall/blob/main/docs/api.md

## GET /api/cards/search

Query params: \`q\` (Hellfall/Scryfall-like search), \`format\` (default \`json\`), \`order\`.

Example:

\`\`\`
GET ${PUBLIC_API_BASE}/api/cards/search?q=set:HC6%20unique:prints&format=json
\`\`\`

JSON body: \`{ "object": "list", "total_cards": N, "details": "…", "warnings"?: string[], "data": HCCard[] }\`.

## GET|POST /api/cards/random

Optional \`q\`. POST \`{ "num": N }\` for up to 100 random cards. Always JSON.

## GET /api/cards/load

Full catalog \`{ "data": HCCard[] }\` (or 302 to GCS catalog for non-browser clients).

## GET /api/cards/:uuid?format=json|text

Single card by print UUID.

## GET /api/cards/:uuid/tags

Public \`base_tags\` read.

## Other public reads

- \`GET /api/frontpage/today\`
- \`GET /api/frontpage/archive\`
- \`GET /api/me\` (session probe)

No API key for the endpoints above. Server-side clients do not need CORS.
`;

function loadMarkdown(): string {
  const candidates = [
    join(process.cwd(), 'docs/api.md'),
    join(process.cwd(), '../docs/api.md'),
    join(process.cwd(), '../../docs/api.md'),
    join(dirname(fileURLToPath(import.meta.url)), '../../../../docs/api.md'),
  ];
  for (const path of candidates) {
    try {
      return readFileSync(path, 'utf8');
    } catch {
      /* try next */
    }
  }
  return EMBEDDED_API_DOCS;
}

function markdownToSimpleHtml(md: string): string {
  const escaped = md
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Hellfall Public API</title>
  <style>
    :root { color-scheme: light dark; }
    body { font-family: ui-sans-serif, system-ui, sans-serif; line-height: 1.5; max-width: 52rem; margin: 2rem auto; padding: 0 1rem; }
    pre { overflow-x: auto; padding: 0.75rem; border-radius: 0.5rem; background: #1111; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.9em; }
    a { color: inherit; }
    .note { opacity: 0.8; font-size: 0.95em; }
  </style>
</head>
<body>
  <p class="note">Canonical host: <a href="${PUBLIC_API_BASE}">${PUBLIC_API_BASE}</a>
  · Legacy: <a href="${LEGACY_API_BASE}">${LEGACY_API_BASE}</a>
  · Raw: <a href="/docs.md">/docs.md</a></p>
  <pre>${escaped}</pre>
</body>
</html>`;
}

export async function publicApiDocsHandler(
  req: HandlerRequest,
  res: HandlerResponse,
  asMarkdown: boolean
): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const headers = withCors({ 'Content-Type': 'application/json' }, req);
    Object.entries(headers).forEach(([k, v]) => res.setHeader(k, v));
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, HEAD');
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  const md = loadMarkdown();
  if (asMarkdown) {
    const headers = withCors(
      {
        'Content-Type': 'text/markdown; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
      },
      req
    );
    Object.entries(headers).forEach(([k, v]) => res.setHeader(k, v));
    res.statusCode = 200;
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    res.end(md);
    return;
  }

  const html = markdownToSimpleHtml(md);
  const headers = withCors(
    {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
    req
  );
  Object.entries(headers).forEach(([k, v]) => res.setHeader(k, v));
  res.statusCode = 200;
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  res.end(html);
}
