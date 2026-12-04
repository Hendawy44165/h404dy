/**
 * hooks.ts
 *
 * Typed React-Redux hooks for the storefront. Using these instead of the raw
 * `useDispatch`/`useSelector` gives components `AppDispatch` and `RootState`
 * typing without per-call generics.
 */

import { useDispatch, useSelector, type TypedUseSelectorHook } from 'react-redux'
import type { AppDispatch, RootState } from './store'

/**
 * Typed `useDispatch` bound to the app store's dispatch type.
 */
export const useAppDispatch = useDispatch.withTypes<AppDispatch>()
/**
 * Typed `useSelector` bound to the app's root state.
 */
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector
