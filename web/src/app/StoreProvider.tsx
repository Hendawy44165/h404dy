'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { Provider } from 'react-redux'
import { getCart } from '@/services/cart'
import { cartFailed, cartLoaded, cartLoading } from '@/store/features/cartSlice'
import { useAppDispatch } from '@/store/hooks'
import { makeStore, type AppStore } from '@/store/store'

function CartBootstrap() {
  const dispatch = useAppDispatch()

  useEffect(() => {
    let active = true
    dispatch(cartLoading())
    getCart()
      .then((cart) => {
        if (active) dispatch(cartLoaded(cart))
      })
      .catch((error: unknown) => {
        if (active) {
          dispatch(cartFailed(error instanceof Error ? error.message : 'تعذر تحميل الحقيبة.'))
        }
      })
    return () => {
      active = false
    }
  }, [dispatch])

  return null
}

export default function StoreProvider({ children }: { children: ReactNode }) {
  const storeRef = useRef<AppStore | null>(null)
  if (!storeRef.current) storeRef.current = makeStore()

  return (
    <Provider store={storeRef.current}>
      <CartBootstrap />
      {children}
    </Provider>
  )
}
