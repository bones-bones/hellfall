import type { FrontPageConfig } from '@hellfall/shared/utils';
import { getAuthApiUrl } from '../auth/getAuthApiUrl';

export const ARCHIVE_PAGE_SIZE = 30;

const FRONT_PAGE_ERROR_MESSAGES: Record<string, string> = {
  not_in_guild: 'Only Discord guild members can submit a front page.',
  invalid_card_ids: 'Pick six valid cards.',
  unknown_card_ids: 'One or more cards are not in the catalog.',
  duplicate_card_ids: 'Each card can only be used once.',
  invalid_theme: 'Theme is required and must be under the length limit.',
  invalid_body: 'Invalid submission.',
  invalid_json: 'Invalid submission.',
  invalid_id: 'Invalid front page id.',
  invalid_session: 'You need to log in again.',
  discord_oauth_expired: 'Your Discord login expired. Log in again.',
  not_found: 'Front page not found.',
  unauthorized: 'You need to log in again.',
  server_error: 'Something went wrong. Try again.',
};

function friendlyError(reason: string | undefined, fallback: string): string {
  if (!reason) return fallback;
  return FRONT_PAGE_ERROR_MESSAGES[reason] ?? fallback;
}

function baseUrl(): string {
  return getAuthApiUrl().replace(/\/$/, '');
}

export async function fetchTodayFrontPage(): Promise<{
  date: string;
  frontPage: FrontPageConfig | null;
}> {
  const res = await fetch(`${baseUrl()}/api/frontpage/today`);
  if (!res.ok) throw new Error('Failed to load today’s front page');
  const data = (await res.json()) as {
    ok: boolean;
    date: string;
    frontPage: FrontPageConfig | null;
  };
  return { date: data.date, frontPage: data.frontPage ?? null };
}

export async function fetchFrontPageArchive(before?: string): Promise<FrontPageConfig[]> {
  const params = new URLSearchParams({ limit: String(ARCHIVE_PAGE_SIZE) });
  if (before) params.set('before', before);
  const res = await fetch(`${baseUrl()}/api/frontpage/archive?${params}`);
  if (!res.ok) throw new Error('Failed to load archive');
  const data = (await res.json()) as { ok: boolean; frontPages: FrontPageConfig[] };
  return data.frontPages ?? [];
}

export async function fetchMyFrontPage(): Promise<{
  queued: FrontPageConfig | null;
  canSubmit: boolean;
}> {
  const res = await fetch(`${baseUrl()}/api/frontpage/mine`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to load your front page');
  const data = (await res.json()) as {
    ok: boolean;
    queued: FrontPageConfig | null;
    canSubmit: boolean;
  };
  return { queued: data.queued ?? null, canSubmit: data.canSubmit !== false };
}

export async function saveMyFrontPage(theme: string, cardIds: string[]): Promise<FrontPageConfig> {
  const res = await fetch(`${baseUrl()}/api/frontpage/mine`, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ theme, cardIds }),
  });
  const data = (await res.json()) as {
    ok: boolean;
    reason?: string;
    frontPage?: FrontPageConfig;
  };
  if (!res.ok || !data.frontPage) {
    throw new Error(friendlyError(data.reason, 'Failed to save front page'));
  }
  return data.frontPage;
}

export async function deleteMyFrontPage(): Promise<void> {
  const res = await fetch(`${baseUrl()}/api/frontpage/mine`, {
    method: 'DELETE',
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to delete front page');
}

export async function fetchAdminFrontPages(): Promise<{
  queued: FrontPageConfig[];
  shown: FrontPageConfig[];
  removed: FrontPageConfig[];
}> {
  const res = await fetch(`${baseUrl()}/api/frontpage/admin`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to load admin front pages');
  const data = (await res.json()) as {
    ok: boolean;
    queued: FrontPageConfig[];
    shown: FrontPageConfig[];
    removed: FrontPageConfig[];
  };
  return {
    queued: data.queued ?? [],
    shown: data.shown ?? [],
    removed: data.removed ?? [],
  };
}

export async function adminRemoveFrontPage(id: string): Promise<FrontPageConfig> {
  const res = await fetch(`${baseUrl()}/api/frontpage/admin/${encodeURIComponent(id)}/remove`, {
    method: 'POST',
    credentials: 'include',
  });
  const data = (await res.json()) as {
    ok: boolean;
    reason?: string;
    frontPage?: FrontPageConfig;
  };
  if (!res.ok || !data.frontPage) {
    throw new Error(friendlyError(data.reason, 'Failed to remove front page'));
  }
  return data.frontPage;
}
