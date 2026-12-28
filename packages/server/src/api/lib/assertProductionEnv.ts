import { env } from './env.ts';

function isCloudRun(): boolean {
  return Boolean(process.env.K_SERVICE);
}

function isProductionRuntime(): boolean {
  return process.env.NODE_ENV === 'production' || isCloudRun();
}

/**
 * Fail fast on misconfiguration that would grant every caller a contributor
 * session, or otherwise treat production as local auth bypass.
 */
export function assertProductionEnv(): void {
  const authUrl = env.AUTH_SERVER_URL;
  const bypass = process.env.DEV_AUTH_BYPASS === 'true';
  const authLooksLocal =
    authUrl === 'http://localhost:3003' ||
    authUrl.startsWith('http://localhost:') ||
    authUrl.startsWith('http://127.0.0.1:');

  if (bypass && isProductionRuntime()) {
    throw new Error(
      'DEV_AUTH_BYPASS must not be set in production / Cloud Run (would authenticate every request as a contributor)'
    );
  }

  if (authLooksLocal && isProductionRuntime()) {
    throw new Error(
      `AUTH_SERVER_URL must be the public HTTPS service URL in production (got ${authUrl})`
    );
  }
}
