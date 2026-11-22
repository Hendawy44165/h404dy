'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export default function SiteFooter() {
  const isHome = usePathname() === '/'

  if (isHome) {
    return (
      <footer className="site-footer home-site-footer">
        <div className="page-shell home-footer-grid">
          <div className="home-footer-brand">
            <Link className="wordmark" href="/">H404DY<span>®</span></Link>
            <p>ملابس مستوحاة من عالم الهندسة، صُنعت في القاهرة.</p>
            <span className="home-footer-made">H404DY / CAIRO</span>
          </div>
          <div>
            <h2>تسوّق</h2>
            <Link href="/products">كل المنتجات</Link>
            <Link href="/#collections">اختياراتنا</Link>
            <Link href="/#catalog">تصفّح المجموعة</Link>
          </div>
          <div>
            <h2>استكشف</h2>
            <Link href="/#story">عن المجموعة</Link>
            <Link href="/#catalog">التصميم والخامة</Link>
            <Link href="/cart">الحقيبة</Link>
          </div>
          <div>
            <h2>H404DY</h2>
            <p>تصميم من القاهرة، بهوية هندسية.</p>
            <Link href="/">الصفحة الرئيسية</Link>
          </div>
        </div>
        <div className="page-shell home-footer-bottom">
          <span>© H404DY</span>
          <span>صُنعت في القاهرة</span>
        </div>
      </footer>
    )
  }

  return (
    <footer className="site-footer">
      <div className="page-shell footer-inner">
        <Link className="wordmark" href="/">H404DY<span>®</span></Link>
        <p>ملابس مستوحاة من عالم الهندسة، صُنعت في القاهرة.</p>
        <span>© H404DY</span>
      </div>
    </footer>
  )
}
