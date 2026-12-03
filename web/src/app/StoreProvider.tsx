'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { Provider } from 'react-redux'
import { ApiError, refreshAuthSession } from '@/services/api'
import { ensureGuestSession, getMe } from '@/services/auth'
import { getCart } from '@/services/cart'
import { authFailed, authLoaded, authLoading } from '@/store/features/authSlice'
import { cartFailed, cartLoaded, cartLoading } from '@/store/features/cartSlice'
import { useAppDispatch } from '@/store/hooks'
import { makeStore, type AppStore } from '@/store/store'

const REFRESH_INTERVAL_MS = 10 * 60 * 1000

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
