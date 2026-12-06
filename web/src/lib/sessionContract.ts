/**
 * sessionContract.ts
 *
 * Shared constants for the proxy <-> client session-recovery contract.
 */

/** Response header present when the proxy created a fresh guest session. */
export const SESSION_RECOVERED_HEADER = 'x-h404dy-session-recovered'

/** Header value used when the browser was switched to a guest identity. */
export const SESSION_RECOVERED_GUEST = 'guest'
