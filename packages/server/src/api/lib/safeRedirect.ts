import { env } from './env.ts';
import { getAllowedOrigin, isConfiguredAllowedOrigin, isLocalhostOrigin } from './cors.ts';

/**
 * Resolve a logout (or similar) redirect target safely.
 * Allows same-site relative paths and origins on the CORS allowlist.
 */
export function safeRedirectUrl(candidate: unknown, fallback: string = env.FRONTEND_URL): string {
  if (typeof candidate !== 'string' || !candidate.trim()) return fallback;
  const value = candidate.trim();

  // Relative path on this app (reject protocol-relative //evil.com)
  if (value.startsWith('/') && !value.startsWith('//')) {
    try {
      return new URL(value, getAllowedOrigin()).toString();
    } catch {
      return fallback;
    }
  }

  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return fallback;
    if (isConfiguredAllowedOrigin(url.origin)) return url.toString();
    if (
      process.env.NODE_ENV !== 'production' &&
      !process.env.K_SERVICE &&
      isLocalhostOrigin(url.origin)
    ) {
      return url.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}
