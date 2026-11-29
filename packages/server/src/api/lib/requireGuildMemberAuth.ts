import type { HandlerRequest, HandlerResponse } from './types.ts';
import { getSession, resolveGuildRoles } from './session.ts';

export type GuildMemberAuthUser = {
  userId: string;
  username: string;
  discord_access_token: string;
};

/** Verifies session and Discord guild membership (any role). Returns user or sends error and returns null. */
export async function requireGuildMemberAuth(
  req: HandlerRequest,
  res: HandlerResponse,
  failSilently?: boolean
): Promise<GuildMemberAuthUser | null> {
  const payload = await getSession(req);
  if (!payload) {
    if (!failSilently) {
      res.statusCode = 401;
      res.end(JSON.stringify({ ok: false, reason: 'invalid_session' }));
    }
    return null;
  }

  if (!payload.discord_access_token) {
    if (!failSilently) {
      res.statusCode = 401;
      res.end(JSON.stringify({ ok: false, reason: 'invalid_session' }));
    }
    return null;
  }

  const guild = await resolveGuildRoles(payload, res);
  if (guild.kind === 'oauth_invalid') {
    if (!failSilently) {
      res.statusCode = 401;
      res.end(JSON.stringify({ ok: false, reason: 'discord_oauth_expired' }));
    }
    return null;
  }
  if (guild.kind === 'not_member') {
    if (!failSilently) {
      res.statusCode = 403;
      res.end(JSON.stringify({ ok: false, reason: 'not_in_guild' }));
    }
    return null;
  }

  const username = guild.nick || payload.username || payload.sub;

  return {
    userId: payload.sub,
    username,
    discord_access_token: payload.discord_access_token,
  };
}
