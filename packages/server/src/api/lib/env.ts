/**
 * Server-side env. Set these in .env for local dev or in your deployment config.
 */
export const HELLSCUBE_GCS_BUCKET = 'hellscube-images';

export const env = {
  get DISCORD_CLIENT_ID(): string {
    const v = process.env.DISCORD_CLIENT_ID;
    if (!v) throw new Error('DISCORD_CLIENT_ID is required');
    return v;
  },
  get DISCORD_CLIENT_SECRET(): string {
    const v = process.env.DISCORD_CLIENT_SECRET;
    if (!v) throw new Error('DISCORD_CLIENT_SECRET is required');
    return v;
  },
  get JWT_SECRET(): string {
    const v = process.env.JWT_SECRET;
    if (!v) throw new Error('JWT_SECRET is required');
    return v;
  },

  get AUTH_SERVER_URL(): string {
    const v = process.env.AUTH_SERVER_URL;
    if (!v) return 'http://localhost:3003';
    return v.startsWith('http') ? v : `https://${v}`;
  },
  /** Where to send the user after login (e.g. https://yoursite.github.io/hellfall). */
  get FRONTEND_URL(): string {
    return process.env.FRONTEND_URL || 'http://localhost:3003';
  },
  get COOKIE_NAME(): string {
    return process.env.COOKIE_NAME || 'hellfall_session';
  },
  /** Optional: e.g. .skeleton.club so cookie works across subdomains (skeleton.club + api.skeleton.club). */
  get COOKIE_DOMAIN(): string | undefined {
    const v = process.env.COOKIE_DOMAIN;
    return v === '' ? undefined : v;
  },
  get JWT_ISSUER(): string {
    return process.env.JWT_ISSUER || 'hellfall-auth';
  },

  get DISCORD_GUILD_ID(): string | undefined {
    return process.env.DISCORD_GUILD_ID;
  },
  /** Override contributor role snowflake for tag APIs (defaults to constant in discord/constants.ts). */
  get DISCORD_DATABASE_CONTRIBUTOR_ROLE_ID(): string | undefined {
    const v = process.env.DISCORD_TAG_ROLE_ID?.trim();
    return v || undefined;
  },
  /** Role ID required for /api/tag. Set when ready. */
  get DISCORD_TAG_ROLE_ID(): string | undefined {
    return process.env.DISCORD_TAG_ROLE_ID;
  },

  /** Firestore database for Hellscube cards (card data + tag overrides + audit). */
  get FIRESTORE_DATABASE_ID(): string {
    return process.env.FIRESTORE_DATABASE_ID?.trim() || 'hellscube';
  },

  /** Collection holding card documents (document id = card id). */
  get FIRESTORE_CARDS_COLLECTION(): string {
    return process.env.FIRESTORE_CARDS_COLLECTION?.trim() || 'cards';
  },

  /** Subcollection under each card doc for edit audit entries. */
  get FIRESTORE_AUDIT_SUBCOLLECTION(): string {
    return process.env.FIRESTORE_AUDIT_SUBCOLLECTION?.trim() || 'audit';
  },

  /** Collection for staged changesets awaiting admin review. */
  get FIRESTORE_CHANGESETS_COLLECTION(): string {
    return process.env.FIRESTORE_CHANGESETS_COLLECTION?.trim() || 'changesets';
  },

  /** Collection for daily front-page configs (theme + 6 cards). */
  get FIRESTORE_FRONTPAGES_COLLECTION(): string {
    return process.env.FIRESTORE_FRONTPAGES_COLLECTION?.trim() || 'frontPages';
  },

  /** Discord role ID for admin actions (accept/reject changesets). */
  get DISCORD_ADMIN_ROLE_ID(): string {
    return process.env.DISCORD_ADMIN_ROLE_ID?.trim() || '';
  },

  /** Override catalog-sync role snowflake (defaults to CATALOG_SYNC_ROLE in discord/constants.ts). */
  get DISCORD_CATALOG_SYNC_ROLE_ID(): string | undefined {
    const v = process.env.DISCORD_CATALOG_SYNC_ROLE_ID?.trim();
    return v || undefined;
  },

  /** Override judge role snowflake (defaults to JUDGE_ROLE in discord/constants.ts). */
  get DISCORD_JUDGE_ROLE_ID(): string | undefined {
    const v = process.env.DISCORD_JUDGE_ROLE_ID?.trim();
    return v || undefined;
  },

  /** GCS bucket for published catalog snapshots and card/token images. */
  get CATALOG_GCS_BUCKET(): string {
    const v = process.env.CATALOG_GCS_BUCKET?.trim();
    return v || HELLSCUBE_GCS_BUCKET;
  },

  get CATALOG_GCS_OBJECT(): string {
    return process.env.CATALOG_GCS_OBJECT?.trim() || 'catalog.json';
  },

  get CATALOG_GCS_MANIFEST_OBJECT(): string {
    return process.env.CATALOG_GCS_MANIFEST_OBJECT?.trim() || 'catalog-manifest.json';
  },

  /** Override public catalog URL for GET /api/cards/load redirects (defaults to storage.googleapis.com URL). */
  get CATALOG_PUBLIC_URL(): string | undefined {
    const v = process.env.CATALOG_PUBLIC_URL?.trim();
    return v || undefined;
  },

  /** Debounce window before exporting Firestore → cache/GCS after postcard ingest. */
  get CATALOG_PUBLISH_DEBOUNCE_MS(): number {
    const fromEnv = Number(process.env.CATALOG_PUBLISH_DEBOUNCE_MS);
    return Number.isFinite(fromEnv) && fromEnv >= 0 ? fromEnv : 30_000;
  },

  /** GCS bucket for card and token images (mork postcard `imageBase64` uploads). */
  get IMAGE_GCS_CARD_IMAGE_BUCKET(): string {
    const v = process.env.IMAGE_GCS_CARD_IMAGE_BUCKET?.trim();
    return v || HELLSCUBE_GCS_BUCKET;
  },

  /** Bearer token for mork `POST /api/cards/postcard` (server-to-server). */
  get MORK_POSTCARD_API_KEY(): string | undefined {
    const v = process.env.MORK_POSTCARD_API_KEY?.trim();
    return v || undefined;
  },

  /** Bearer token for `POST /api/admin/catalog/sync` (deploy/CI). */
  get CATALOG_SYNC_API_KEY(): string | undefined {
    const v = process.env.CATALOG_SYNC_API_KEY?.trim();
    return v || undefined;
  },

  /**
   * Bearer token for `POST /api/watchwolf`. When unset, POSTs are rejected (fail closed).
   * The public WatchWolf UI uses a separate Cloud Run service; this endpoint is legacy.
   */
  get WATCHWOLF_API_KEY(): string | undefined {
    const v = process.env.WATCHWOLF_API_KEY?.trim();
    return v || undefined;
  },
};
