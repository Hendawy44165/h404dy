/**
 * catalogSlice.ts
 *
 * Redux slice caching a flat product list for client-side catalog use. State
 * shape: `{ products, status, error }`. Exported actions: `catalogLoading`,
 * `catalogLoaded`, `catalogFailed`.
 */

import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { Product } from '@/types/catalog'

/**
 * Shape of the catalog slice: cached products plus load status.
 */
interface CatalogState {
  products: Product[]
  status: 'idle' | 'loading' | 'succeeded' | 'failed'
  error: string | null
}

/**
 * Initial catalog state: empty list, idle, no error.
 */
const initialState: CatalogState = { products: [], status: 'idle', error: null }

/**
 * Catalog slice definition and reducer map.
 */
const catalogSlice = createSlice({
  name: 'catalog',
  initialState,
  reducers: {
    /**
     * Marks a catalog read as in flight and clears any previous error.
     *
     * @param state - Current catalog state.
     */
    catalogLoading(state) {
      state.status = 'loading'
      state.error = null
    },
    /**
     * Replaces the cached product list and marks the slice succeeded.
     *
     * @param state - Current catalog state.
     * @param action - Payload containing the product array.
     */
    catalogLoaded(state, action: PayloadAction<Product[]>) {
      state.products = action.payload
      state.status = 'succeeded'
    },
    /**
     * Records a catalog read failure.
     *
     * @param state - Current catalog state.
     * @param action - Payload containing the error message.
     */
    catalogFailed(state, action: PayloadAction<string>) {
      state.status = 'failed'
      state.error = action.payload
    },
  },
})

/**
 * Catalog action creators exported for use by components and thunks.
 */
export const { catalogFailed, catalogLoaded, catalogLoading } = catalogSlice.actions
/**
 * Catalog reducer registered on the store.
 */
export default catalogSlice.reducer
