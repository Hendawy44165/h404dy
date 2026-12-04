'use client'

/**
 * Profile route (`/profile`).
 * Guards registered-user access, loads the profile and order history, formats
 * Arabic dates/statuses, and supports logging out back to a guest session.
 */

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  CalendarDays,
  ChevronLeft,
  LogOut,
  Mail,
  Package,
  Phone,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react'
import { ApiError } from '@/services/api'
import { getMe, logout, resetToGuestSession, toArabicAuthError } from '@/services/auth'
import { getCart } from '@/services/cart'
import { authLoaded } from '@/store/features/authSlice'
import { cartLoaded } from '@/store/features/cartSlice'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import type { UserProfileResponse } from '@/types/auth'

/**
 * Maps order status codes to Arabic display labels.
 */
const statusLabels: Record<string, string> = {
  confirmed: 'مؤكد',
  pending: 'قيد الانتظار',
  processing: 'قيد التجهيز',
  shipped: 'تم الشحن',
  delivered: 'تم التوصيل',
  cancelled: 'ملغي',
}

/**
 * Formats an ISO date string as a long Arabic (Egypt) date.
 *
 * @param value Date string, or null.
 * @returns A formatted date, or an em dash for missing/invalid values.
 */
function formatDate(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('ar-EG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date)
}

/**
 * Resolves an order status code to its Arabic label.
 *
 * @param status Order status code.
 * @returns The translated label, or the raw status when unknown.
 */
function statusLabel(status: string): string {
  return statusLabels[status] ?? status
}

/**
 * Sums the quantities of all items in an order.
 *
 * @param order Order from the profile response.
 * @returns Total number of pieces in the order.
 */
function itemCount(order: UserProfileResponse['orders'][number]): number {
  return order.items.reduce((total, item) => total + item.quantity, 0)
}

/**
 * Registered user's profile and order history view.
 * Redirects guests to auth, fetches profile data once authenticated, and
 * renders loading/error states, account details, and the order list.
 *
 * @returns The profile page content for the current auth state.
 */
export default function ProfilePage() {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const auth = useAppSelector((state) => state.auth)
  const [profile, setProfile] = useState<UserProfileResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)
  const leavingRef = useRef(false)

  useEffect(() => {
    if (leavingRef.current) return
    if (auth.status === 'idle' || auth.status === 'loading') return
    if (!auth.user || auth.user.accountType !== 'registered') {
      router.replace('/auth?next=/profile')
      return
    }

    let active = true
    setLoading(true)
    setError('')
    getMe()
      .then((result) => {
        if (active) setProfile(result)
      })
      .catch((reason: unknown) => {
        if (!active) return
        if (reason instanceof ApiError && reason.status === 401) {
          router.replace('/auth?next=/profile')
          return
        }
        setError(toArabicAuthError(reason))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [auth.status, auth.user, router])

  /**
   * Logs the user out, resets to a guest session, refreshes the cart, and
   * navigates home. Restores the page on failure.
   */
  async function handleLogout() {
    leavingRef.current = true
    setLoggingOut(true)
    setError('')
    try {
      await logout()
      const guest = await resetToGuestSession()
      try {
        dispatch(cartLoaded(await getCart()))
      } catch {
        // The next page can retry the cart load.
      }
      dispatch(authLoaded(guest.user))
      router.replace('/')
    } catch (reason) {
      leavingRef.current = false
      setError(toArabicAuthError(reason))
    } finally {
      setLoggingOut(false)
    }
  }

  if (auth.status === 'idle' || auth.status === 'loading' || loading) {
    return (
      <main className="profile-page">
        <div className="profile-container">
          <div className="profile-state-card" role="status">جارٍ تحميل بيانات حسابك…</div>
        </div>
      </main>
    )
  }

  if (error) {
    return (
      <main className="profile-page">
        <div className="profile-container">
          <div className="profile-state-card profile-error" role="alert">
            <h1>تعذر تحميل الحساب</h1>
            <p>{error}</p>
            <button className="profile-action" onClick={() => window.location.reload()}>
              إعادة المحاولة
            </button>
          </div>
        </div>
      </main>
    )
  }

  if (!profile) {
    return (
      <main className="profile-page">
        <div className="profile-container">
          <div className="profile-state-card" role="status">جارٍ تحميل بيانات حسابك…</div>
        </div>
      </main>
    )
  }

  const user = profile.user
  const initials = (user.fullName?.trim() || user.email || 'H').charAt(0).toUpperCase()

  return (
    <main className="profile-page">
      <div className="profile-container">
        <section className="profile-hero">
          <nav className="profile-breadcrumb" aria-label="مسار التنقل">
            <Link href="/">الرئيسية</Link>
            <span aria-hidden="true">/</span>
            <span className="is-current">حسابي</span>
          </nav>
          <div className="profile-hero-row">
            <div>
              <span className="checkout-kicker">
                <span className="checkout-kicker-dot" aria-hidden="true" />
                مساحتك الخاصة
              </span>
              <h1>حسابي وطلباتي</h1>
              <p className="profile-hero-copy">
                كل بياناتك وطلباتك في مكان واحد. الحساب للعرض والمتابعة فقط.
              </p>
            </div>
            <span className="profile-member-chip">
              <CalendarDays size={16} aria-hidden="true" />
              عضو منذ {formatDate(user.createdAt)}
            </span>
          </div>
        </section>

        <div className="profile-layout">
          <aside className="profile-sidebar">
            <div className="profile-card">
              <div className="profile-avatar" aria-hidden="true">{initials}</div>
              <h2 className="profile-name">{user.fullName || 'عميل H404DY'}</h2>
              <p className="profile-account-type">حساب مسجل</p>

              <dl className="profile-details">
                <div>
                  <dt>
                    <Mail size={16} aria-hidden="true" />
                    البريد الإلكتروني
                  </dt>
                  <dd dir="ltr">{user.email || '—'}</dd>
                </div>
                <div>
                  <dt>
                    <Phone size={16} aria-hidden="true" />
                    رقم الهاتف
                  </dt>
                  <dd dir="ltr">{user.phone || 'غير مسجل'}</dd>
                </div>
                <div>
                  <dt>
                    <CalendarDays size={16} aria-hidden="true" />
                    تاريخ الانضمام
                  </dt>
                  <dd>{formatDate(user.createdAt)}</dd>
                </div>
              </dl>

              <div className="profile-security-note">
                <ShieldCheck size={18} aria-hidden="true" />
                <p>بياناتك وطلباتك لا تظهر إلا لحسابك بعد تسجيل الدخول.</p>
              </div>

              <button
                type="button"
                className="profile-logout"
                onClick={() => void handleLogout()}
                disabled={loggingOut}
              >
                <LogOut size={17} aria-hidden="true" />
                {loggingOut ? 'جارٍ تسجيل الخروج…' : 'تسجيل الخروج'}
              </button>
            </div>
          </aside>

          <section className="profile-orders" aria-labelledby="profile-orders-title">
            <header className="profile-orders-head">
              <div>
                <span className="checkout-kicker">
                  <span className="checkout-kicker-dot" aria-hidden="true" />
                  سجل الطلبات
                </span>
                <h2 id="profile-orders-title">طلباتي</h2>
              </div>
              <span className="profile-orders-count">
                {profile.orders.length.toLocaleString('ar-EG')} طلب
              </span>
            </header>

            {profile.orders.length === 0 ? (
              <div className="profile-empty">
                <span className="profile-empty-icon">
                  <ShoppingBag size={28} aria-hidden="true" />
                </span>
                <h3>لا توجد طلبات بعد</h3>
                <p>ابدأ التسوق وأضف قطعك المفضلة إلى الحقيبة، وستظهر طلباتك هنا.</p>
                <Link className="profile-action" href="/products">تصفح المنتجات</Link>
              </div>
            ) : (
              <ul className="profile-order-list">
                {profile.orders.map((order) => (
                  <li key={order.id}>
                    <Link
                      className="profile-order-card"
                      href={`/orders/${encodeURIComponent(order.orderNumber)}`}
                    >
                      <span className="profile-order-icon">
                        <Package size={20} aria-hidden="true" />
                      </span>
                      <span className="profile-order-main">
                        <span className="profile-order-number" dir="ltr">
                          {order.orderNumber}
                        </span>
                        <span className="profile-order-meta">
                          {formatDate(order.createdAt)} • {itemCount(order).toLocaleString('ar-EG')} قطعة
                        </span>
                      </span>
                      <span className={`profile-order-status is-${order.status}`}>
                        {statusLabel(order.status)}
                      </span>
                      <span className="profile-order-total">
                        {order.totalAmount.toLocaleString('ar-EG')} ج.م
                      </span>
                      <ChevronLeft className="profile-order-arrow" size={18} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </main>
  )
}
