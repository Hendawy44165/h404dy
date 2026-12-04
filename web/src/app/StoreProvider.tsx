'use client'

/**
 * Redux store provider for the App Router.
 * Creates a single store instance per client, bootstraps the auth/cart session
 * on mount, and refreshes the auth session on a recurring interval.
 */
import { useEffect, useRef, type ReactNode } from 'react'
import { Provider } from 'react-redux'
import { ApiError, refreshAuthSession } from '@/services/api'
import { ensureGuestSession, getMe } from '@/services/auth'
import { getCart } from '@/services/cart'
import { authFailed, authLoaded, authLoading } from '@/store/features/authSlice'
import { cartFailed, cartLoaded, cartLoading } from '@/store/features/cartSlice'
import { useAppDispatch } from '@/store/hooks'
import { makeStore, type AppStore } from '@/store/store'

/** How often the auth session is silently refreshed, in milliseconds. */
const REFRESH_INTERVAL_MS = 10 * 60 * 1000

/**
 * Invisible bootstrap component mounted inside the store provider.
 * Loads the current user (falling back to a guest session on 401), hydrates the
 * cart, and periodically refreshes the auth session.
 * @returns Nothing; renders null and only performs side effects.
 */
function SessionBootstrap() {
  const dispatch = useAppDispatch()

  useEffect(() => {
    let active = true

    async function bootstrap() {
      dispatch(authLoading())
      dispatch(cartLoading())
      try {
        let user
        try {
          user = (await getMe()).user
        } catch (error) {
          if (error instanceof ApiError && error.status === 401) {
            user = (await ensureGuestSession()).user
          } else {
            throw error
          }
        }
        if (!active) return
        dispatch(authLoaded(user))
        const cart = await getCart()
        if (!active) return
        dispatch(cartLoaded(cart))
      } catch (error) {
        if (!active) return
        const message = error instanceof Error ? error.message : 'تعذر تحميل بيانات الحساب.'
        dispatch(authFailed(message))
        dispatch(cartFailed(message))
      }
    }

    void bootstrap()
    return () => {
      active = false
    }
  }, [dispatch])

  useEffect(() => {
    const interval = window.setInterval(() => {
      void refreshAuthSession()
    }, REFRESH_INTERVAL_MS)
    return () => window.clearInterval(interval)
  }, [])

  return null
}

/**
 * Client wrapper that supplies the Redux store to the app.
 * @param children - React subtree that receives the Redux context.
 * @returns The react-redux Provider with session bootstrap and children.
 */
export default function StoreProvider({ children }: { children: ReactNode }) {
  const storeRef = useRef<AppStore | null>(null)
  if (!storeRef.current) storeRef.current = makeStore()

  return (
    <Provider store={storeRef.current}>
      <SessionBootstrap />
      {children}
    </Provider>
  )
}
