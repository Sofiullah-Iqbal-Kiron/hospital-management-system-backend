/**
 * Returns the current instant as an ISO 8601 UTC string.
 * e.g. "2026-04-15T07:06:45.158Z"
 *
 * Use this everywhere a timestamp is needed to guarantee consistency
 * across the entire application. Consumers are responsible for converting
 * to a display timezone on the client side.
 */
export const nowIso = (): string => new Date().toISOString()
