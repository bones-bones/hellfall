import {
  env,
  withCors,
  getSession,
  resolveGuildRoles,
  HandlerRequest,
  HandlerResponse,
} from './lib';
import {
  CATALOG_SYNC_ROLE,
  DATABASE_CONTRIBUTOR,
  JUDGE_ROLE,
  hasChangesetApproverRole,
} from './discord';

export const meHandler = async (req: HandlerRequest, res: HandlerResponse): Promise<void> => {
  const headers = withCors({ 'Content-Type': 'application/json' }, req);
  Object.entries(headers).forEach(([k, v]) => res.setHeader(k, v));

  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET');
    res.end();
    return;
  }

  const payload = await getSession(req);
  if (!payload) {
    res.statusCode = 200;
    res.end(JSON.stringify({ user: null }));
    return;
  }

  let guild: { nick: string | null; roles: string[] } | null = null;
  const result = await resolveGuildRoles(payload, res);
  if (result.kind === 'ok') {
    guild = { nick: result.nick, roles: result.roles };
  }

  const contributorRoleId = env.DISCORD_TAG_ROLE_ID ?? DATABASE_CONTRIBUTOR;
  const syncRoleId = env.DISCORD_CATALOG_SYNC_ROLE_ID ?? CATALOG_SYNC_ROLE;
  const judgeRoleId = env.DISCORD_JUDGE_ROLE_ID ?? JUDGE_ROLE;
  const roles = guild?.roles ?? [];
  const isContributor = roles.includes(contributorRoleId);
  const isAdmin = Boolean(env.DISCORD_ADMIN_ROLE_ID) && roles.includes(env.DISCORD_ADMIN_ROLE_ID);
  const isJudge = roles.includes(judgeRoleId);
  const canSyncCatalog = isAdmin || roles.includes(syncRoleId);
  const canApproveChangesets = hasChangesetApproverRole(
    roles,
    env.DISCORD_ADMIN_ROLE_ID,
    syncRoleId
  );

  res.statusCode = 200;
  // Capability flags only — do not return raw Discord role snowflakes.
  res.end(
    JSON.stringify({
      user: {
        id: payload.sub,
        username: guild?.nick || payload.username,
        avatar: payload.avatar,
        isContributor,
        isAdmin,
        isJudge,
        canSyncCatalog,
        canApproveChangesets,
      },
    })
  );
};
