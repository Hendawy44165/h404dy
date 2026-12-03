import { configureStore } from '@reduxjs/toolkit'
import authReducer from './features/authSlice'
import cartReducer from './features/cartSlice'
import catalogReducer from './features/catalogSlice'

export const makeStore = () =>
  configureStore({
    reducer: { auth: authReducer, cart: cartReducer, catalog: catalogReducer },
  })

export type AppStore = ReturnType<typeof makeStore>
export type RootState = ReturnType<AppStore['getState']>
export type AppDispatch = AppStore['dispatch']
