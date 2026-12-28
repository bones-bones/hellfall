import type { HandlerRequest } from './types.ts';

export class BodyTooLargeError extends Error {
  constructor(public readonly maxBytes: number) {
    super(`request body exceeds ${maxBytes} bytes`);
    this.name = 'BodyTooLargeError';
  }
}

/** Default JSON body cap (1 MiB). Image endpoints pass a higher limit. */
export const DEFAULT_JSON_BODY_LIMIT = 1 * 1024 * 1024;
/** Base64 image payloads (postcard / replace-image) — 21 MiB fits ~15 MiB raw images after base64 overhead. */
export const IMAGE_JSON_BODY_LIMIT = 21 * 1024 * 1024;

/**
 * Read and parse a JSON request body with a hard size limit to avoid OOM.
 * Throws {@link BodyTooLargeError} when the stream exceeds `maxBytes`.
 */
export async function readJsonBody(
  req: HandlerRequest,
  maxBytes: number = DEFAULT_JSON_BODY_LIMIT
): Promise<unknown> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      // Drain remaining stream so the socket can close cleanly.
      req.resume();
      throw new BodyTooLargeError(maxBytes);
    }
    chunks.push(buf);
  }
  const body = Buffer.concat(chunks).toString('utf-8');
  return body ? JSON.parse(body) : {};
}
