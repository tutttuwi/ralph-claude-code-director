/**
 * Shared "is this request from runtime?" gate. The token is currently the
 * default `dev-internal-token`; in Phase 3 it gets rotated via env.
 */
const EXPECTED = process.env.RUNTIME_INTERNAL_TOKEN ?? 'dev-internal-token';

export function isInternalRequest(req: Request): boolean {
  const provided = req.headers.get('x-runtime-token');
  if (!provided) return false;
  // constant-time compare not strictly required for a localhost token
  return provided === EXPECTED;
}
