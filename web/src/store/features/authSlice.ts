import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { AuthUser } from '@/types/auth'

interface AuthState {
  user: AuthUser | null
  status: 'idle' | 'loading' | 'ready' | 'failed'
  error: string | null
}

const initialState: AuthState = {
  user: null,
  status: 'idle',
  error: null,
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    authLoading(state) {
      state.status = 'loading'
      state.error = null
    },
    authLoaded(state, action: PayloadAction<AuthUser>) {
      state.user = action.payload
      state.status = 'ready'
      state.error = null
    },
    authFailed(state, action: PayloadAction<string>) {
      state.user = null
      state.status = 'failed'
      state.error = action.payload
    },
    authCleared(state) {
      state.user = null
      state.status = 'idle'
      state.error = null
    },
  },
})

export const { authCleared, authFailed, authLoaded, authLoading } = authSlice.actions
export default authSlice.reducer
