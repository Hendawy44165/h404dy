/**
 * authSlice.ts
 *
 * Redux slice describing the authenticated user session. State shape:
 * `{ user, status, error }`. Reducers cover loading, successful load,
 * failure and clearing. Exported actions: `authLoading`, `authLoaded`,
 * `authFailed`, `authCleared`.
 */

import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { AuthUser } from '@/types/auth'

/**
 * Shape of the auth slice: current user plus request status and error text.
 */
interface AuthState {
  user: AuthUser | null
  status: 'idle' | 'loading' | 'ready' | 'failed'
  error: string | null
}

/**
 * Initial auth state: no user, idle status, no error.
 */
const initialState: AuthState = {
  user: null,
  status: 'idle',
  error: null,
}

/**
 * Auth slice definition and reducer map.
 */
const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    /**
     * Marks an auth request as in flight and clears any previous error.
     *
     * @param state - Current auth state (mutated by Immer).
     */
    authLoading(state) {
      state.status = 'loading'
      state.error = null
    },
    /**
     * Stores the resolved user and marks the slice ready.
     *
     * @param state - Current auth state.
     * @param action - Payload containing the authenticated user.
     */
    authLoaded(state, action: PayloadAction<AuthUser>) {
      state.user = action.payload
      state.status = 'ready'
      state.error = null
    },
    /**
     * Clears the user and records an error message.
     *
     * @param state - Current auth state.
     * @param action - Payload containing the error message.
     */
    authFailed(state, action: PayloadAction<string>) {
      state.user = null
      state.status = 'failed'
      state.error = action.payload
    },
    /**
     * Resets the slice to its signed-out idle state.
     *
     * @param state - Current auth state.
     */
    authCleared(state) {
      state.user = null
      state.status = 'idle'
      state.error = null
    },
  },
})

/**
 * Action creators exported for dispatching from components and thunks.
 */
export const { authCleared, authFailed, authLoaded, authLoading } = authSlice.actions
/**
 * Auth reducer registered on the store.
 */
export default authSlice.reducer
