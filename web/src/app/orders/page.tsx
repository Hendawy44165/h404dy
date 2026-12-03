'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function OrdersPage() {
  const router = useRouter()

  useEffect(() => {
    router.replace('/profile')
  }, [router])

  return (
    <main className="page-shell order-history">
      <div className="state-message" role="status">جارٍ تحويلك إلى صفحة حسابك…</div>
    </main>
  )
}
