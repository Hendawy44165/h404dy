/**
 * cartSlice.ts
 *
 * Redux slice holding the server cart and its request state. State shape:
 * `{ cart, status, error, mutationPending }`. Exported actions:
 * `cartLoading`, `cartLoaded`, `cartFailed`, `cartMutationStarted`,
 * `cartMutationFailed`.
 */

import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { Cart } from '@/types/cart'

/**
 * Shape of the cart slice: cart data plus read/mutation status.
 */
interface CartState {
  cart: Cart | null
  status: 'idle' | 'loading' | 'ready' | 'failed'
  error: string | null
  mutationPending: boolean
}

/**
 * Initial cart state: no cart, idle, no pending mutation.
 */
const initialState: CartState = {
  cart: null,
  status: 'idle',
  error: null,
  mutationPending: false,
}

/**
 * Cart slice definition and reducer map.
 */
const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    /**
     * Marks a cart read as in flight and clears any previous error.
     *
     * @param state - Current cart state.
     */
    cartLoading(state) {
      state.status = 'loading'
      state.error = null
    },
    /**
     * Stores a freshly loaded cart and clears pending mutation state.
     *
     * @param state - Current cart state.
     * @param action - Payload containing the cart.
     */
    cartLoaded(state, action: PayloadAction<Cart>) {
      state.cart = action.payload
      state.status = 'ready'
      state.error = null
      state.mutationPending = false
    },
    /**
     * Records a cart read failure and clears pending mutation state.
     *
     * @param state - Current cart state.
     * @param action - Payload containing the error message.
     */
    cartFailed(state, action: PayloadAction<string>) {
      state.status = 'failed'
      state.error = action.payload
      state.mutationPending = false
    },
    /**
     * Records a mutation failure without discarding the existing cart.
     *
     * @param state - Current cart state.
     * @param action - Payload containing the error message.
     */
    cartMutationFailed(state, action: PayloadAction<string>) {
      state.error = action.payload
      state.mutationPending = false
    },
    /**
     * Marks a cart mutation (add/update/remove) as in flight.
     *
     * @param state - Current cart state.
     */
    cartMutationStarted(state) {
      state.mutationPending = true
      state.error = null
    },
  },
})

/**
 * Cart action creators exported for use by components and thunks.
 */
export const {
  cartFailed,
  cartLoaded,
  cartLoading,
  cartMutationFailed,
  cartMutationStarted,
} = cartSlice.actions
/**
 * Cart reducer registered on the store.
 */
export default cartSlice.reducer
