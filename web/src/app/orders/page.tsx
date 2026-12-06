'use client'

/**
 * Legacy orders index route.
 * Immediately redirects to the user profile page, which hosts order history.
 */
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

/**
 * Renders a transient message while redirecting to the profile page.
 * @returns The redirect placeholder UI.
 */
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
