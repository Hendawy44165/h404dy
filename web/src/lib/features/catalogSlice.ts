import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { Product } from '@/types/catalog'

interface CatalogState {
  products: Product[]
  status: 'idle' | 'loading' | 'succeeded' | 'failed'
  error: string | null
}

const initialState: CatalogState = { products: [], status: 'idle', error: null }

const catalogSlice = createSlice({
  name: 'catalog',
  initialState,
  reducers: {
    catalogLoading(state) {
      state.status = 'loading'
      state.error = null
    },
    catalogLoaded(state, action: PayloadAction<Product[]>) {
      state.products = action.payload
      state.status = 'succeeded'
    },
    catalogFailed(state, action: PayloadAction<string>) {
      state.status = 'failed'
      state.error = action.payload
    },
  },
})

export const { catalogFailed, catalogLoaded, catalogLoading } = catalogSlice.actions
export default catalogSlice.reducer
