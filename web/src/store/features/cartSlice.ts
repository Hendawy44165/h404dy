import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { Cart } from '@/types/cart'

interface CartState {
  cart: Cart | null
  status: 'idle' | 'loading' | 'ready' | 'failed'
  error: string | null
  mutationPending: boolean
}

const initialState: CartState = {
  cart: null,
  status: 'idle',
  error: null,
  mutationPending: false,
}

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    cartLoading(state) {
      state.status = 'loading'
      state.error = null
    },
    cartLoaded(state, action: PayloadAction<Cart>) {
      state.cart = action.payload
      state.status = 'ready'
      state.error = null
      state.mutationPending = false
    },
    cartFailed(state, action: PayloadAction<string>) {
      state.status = 'failed'
      state.error = action.payload
      state.mutationPending = false
    },
    cartMutationFailed(state, action: PayloadAction<string>) {
      state.error = action.payload
      state.mutationPending = false
    },
    cartMutationStarted(state) {
      state.mutationPending = true
      state.error = null
    },
  },
})

export const {
  cartFailed,
  cartLoaded,
  cartLoading,
  cartMutationFailed,
  cartMutationStarted,
} = cartSlice.actions
export default cartSlice.reducer
