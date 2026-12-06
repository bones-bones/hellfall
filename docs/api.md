# Hellfall Public API

**Base URL (canonical):** [`https://api.hellfall.skeleton.club`](https://api.hellfall.skeleton.club)

**Legacy alias (current production until DNS cutover):** [`https://api.skeleton.club`](https://api.skeleton.club)

Hellfall exposes a public HTTP API for searching and reading the Hellscube card catalog. No API key is required for the endpoints below. Responses are JSON unless noted.

Interactive HTML: [`/docs`](https://api.hellfall.skeleton.club/docs) on the API host (same content; available after deploy + domain mapping).

Card objects are Scryfall-shaped plus Hellscube fields (`hcid`, `creators`, `tags`, `kind`, etc.). See also [Scryfall’s card object docs](https://scryfall.com/docs/api/cards).

### Domain mapping

Point `api.hellfall.skeleton.club` at the same Cloud Run service as `api.skeleton.club` (custom domain / load balancer). Until that resolves, use the legacy host. Set `AUTH_SERVER_URL=https://api.hellfall.skeleton.club` after cutover (Discord OAuth redirect URIs must match).

---

## Authentication

| Kind | Used for |
|------|----------|
| **None** | Catalog search, random, load, single-card read, public frontpage |
| Discord session cookie | Contributor / admin UI APIs (not covered here) |
| `Authorization: Bearer …` | Server-to-server integrations (postcard, catalog sync) — private |

This document covers **unauthenticated public read** APIs only.

---

## `GET /api/cards/search`

Search the in-memory Hellscube catalog with Scryfall-like Hellfall query syntax.

### Query parameters

| Param | Required | Description |
|-------|----------|-------------|
| `q` | No | Search query. Multiple `q` values are joined with spaces. Empty → broad match. |
| `format` | No | Default `json`. Also: `xml`, `cockatrice`, `draftmancer`, `tabletopsimulator` (aliases: `cock`, `draft`, `tts`, …). |
| `order` | No | Extra sorts (`sort,dir`); applied for `format=json`. |

### Example

```http
GET /api/cards/search?q=set:HC6%20unique:prints&format=json
Host: api.hellfall.skeleton.club
```

```bash
curl -sS 'https://api.hellfall.skeleton.club/api/cards/search?q=set:HC6%20unique:prints&format=json'
# until DNS cutover:
curl -sS 'https://api.skeleton.club/api/cards/search?q=set:HC6%20unique:prints&format=json'
```

### JSON response (`format=json`)

```json
{
  "object": "list",
  "total_cards": 723,
  "details": "723 cards matching …",
  "warnings": ["Invalid expression \"…\" was ignored. …"],
  "data": [
    {
      "id": "uuid",
      "oracle_id": "uuid",
      "hcid": "1234",
      "name": "Example Card",
      "set": "HC6",
      "image": "https://storage.googleapis.com/…/card.png",
      "tags": ["mse"],
      "kind": "card"
    }
  ]
}
```

| Field | Type | Description |
|-------|------|-------------|
| `object` | string | Always `"list"`. |
| `total_cards` | number | Length of `data`. |
| `details` | string | Human-readable count / summary. |
| `warnings` | string[] | Optional; ignored invalid query fragments. |
| `data` | object[] | Matching cards (full `HCCard` objects). |

Common filters: `set:HC6`, `unique:prints`, `t:creature`, `c:red`, boolean `and` / `or` / `not`, `-` negation, parentheses.

---

## `GET` / `POST` `/api/cards/random`

Pick a random card from the result set of an optional search.

| Param / body | Description |
|--------------|-------------|
| `q` (query) | Optional search query (same language as search). |
| POST JSON `{ "num": N }` | If `N > 1`, return up to 100 random cards (with replacement) as a list. |

`format` is ignored; the response is always JSON.

**Single card (default):** bare card object.

**Multiple (`num > 1`):**

```json
{ "object": "list", "data": [ /* cards */ ] }
```

**Errors:** `404` `{ "ok": false, "reason": "no_cards_found" }`, `400` `invalid_json`, `413` `body_too_large`.

---

## `GET /api/cards/load`

Full catalog as `{ "data": [ /* HCCard */ ] }`.

When a public GCS catalog URL is configured, non-browser clients may receive **302** to that URL (typically `https://storage.googleapis.com/hellscube-images/catalog.json`). Supports `Accept-Encoding: gzip`.

---

## `GET /api/cards/:uuid?format=json|text`

Fetch one card by print UUID (`id`).

| `format` | Result |
|----------|--------|
| `json` | Pretty-printed card JSON |
| `text` | Plaintext rendering |

Missing `format` → `400`. Unknown id → `404`.

---

## `GET /api/cards/:uuid/tags`

Public read of base tags for a card (`base_tags`, `persistEnabled`). No auth.

---

## Other public reads

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/frontpage/today` | Featured daily front page |
| GET | `/api/frontpage/archive` | Past shown pages (`?limit=`, `?before=YYYY-MM-DD`) |
| GET | `/api/me` | Session probe (`{ user: null }` when logged out) |

---

## CORS

Browser calls from allowlisted origins (Hellfall web app / configured `FRONTEND_URL`, plus API hosts) may use credentialed fetch. **Server-side** consumers (bots, Devvit, scripts) call the API directly without CORS.

---

## Terms

Use for Hellscube tooling and community apps. Do not scrape aggressively; prefer `unique:prints` / targeted `q` over repeatedly downloading the full catalog when a search subset suffices. Catalog bulk downloads should use the GCS catalog URL when redirected.

---

## Source

Implementation: [`packages/server`](../packages/server/) (`search.ts`, `loadCards.ts`, `server.ts`).  
Repo docs: [`docs/api.md`](./api.md).
