/**
 * store.ts
 *
 * Redux Toolkit store factory for the storefront. Combines the auth, cart and
 * catalog reducers and exports inferred store/state/dispatch types. The factory
 * shape lets Next.js create a fresh store per client request.
 */

import { configureStore } from '@reduxjs/toolkit'
import authReducer from './features/authSlice'
import cartReducer from './features/cartSlice'
import catalogReducer from './features/catalogSlice'

/**
 * Creates a new Redux store instance.
 *
 * @returns A configured store with auth, cart and catalog reducers.
 */
export const makeStore = () =>
  configureStore({
    reducer: { auth: authReducer, cart: cartReducer, catalog: catalogReducer },
  })

/**
 * Concrete Redux store type returned by `makeStore`.
 */
export type AppStore = ReturnType<typeof makeStore>
/**
 * Root state shape inferred from the store's reducers.
 */
export type RootState = ReturnType<AppStore['getState']>
/**
 * Store dispatch type, including thunk support.
 */
export type AppDispatch = AppStore['dispatch']
