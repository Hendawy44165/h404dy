import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import StoreProvider from './StoreProvider'
import './globals.css'

export const metadata: Metadata = {
  title: 'H404DY — ملابس مستوحاة من عالم الهندسة',
  description: 'هوديز وقطع مصممة بعناية، صُنعت في القاهرة.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl" data-scroll-behavior="smooth">
      <body>
        <StoreProvider>
          <SiteHeader />
          {children}
          <SiteFooter />
        </StoreProvider>
      </body>
    </html>
  )
}
