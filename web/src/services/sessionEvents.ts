/**
 * sessionEvents.ts
 *
 * Small framework-independent event bus used to tell React/Redux that the
 * proxy replaced the current session with a fresh guest identity.
 */

/** Callback invoked after the proxy switched the browser to a guest session. */
export type SessionRecoveredListener = () => void

const listeners = new Set<SessionRecoveredListener>()

/**
 * Subscribe to guest-session recovery events.
 *
 * @param listener - Callback to run when recovery happens.
 * @returns An unsubscribe function.
 */
export function subscribeToSessionRecovered(listener: SessionRecoveredListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * Notify subscribers that the proxy created a fresh guest session.
 *
 * Listener failures are isolated so one broken subscriber cannot stop the
 * others or the originating API request.
 */
export function emitSessionRecovered(): void {
  for (const listener of [...listeners]) {
    try {
      listener()
    } catch {
      // Ignore subscriber failures; the API response is already complete.
    }
  }
}
