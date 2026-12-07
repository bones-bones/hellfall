export type FrontPageStatus = 'queued' | 'shown' | 'removed';

/** Lightweight card display fields for front-page tiles (avoids full catalog on home). */
export interface FrontPageCardPreview {
  id: string;
  hcid: string;
  name: string;
  image: string;
}

/** User-submitted daily front page (theme + 6 cards). */
export interface FrontPageConfig {
  id: string;
  userId: string;
  username: string;
  theme: string;
  /** Exactly 6 card print UUIDs. */
  cardIds: string[];
  /** Display metadata for `cardIds`, same order when present. */
  cards?: FrontPageCardPreview[];
  status: FrontPageStatus;
  /** ISO string when returned from the API. */
  createdAt: string;
  updatedAt: string;
  /** Calendar date `YYYY-MM-DD` in America/Los_Angeles when featured, else null. */
  shownOn: string | null;
}

export const FRONT_PAGE_CARD_COUNT = 6;
export const FRONT_PAGE_THEME_MAX_LEN = 120;
