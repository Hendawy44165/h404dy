/**
 * Root layout for the H404DY storefront.
 * Sets the Arabic RTL document shell, loads brand fonts, and wraps every page in
 * the Redux store provider plus the shared site header and footer.
 */
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import SiteFooter from '@/components/SiteFooter';
import SiteHeader from '@/components/SiteHeader';
import StoreProvider from './StoreProvider';
import './globals.css';

/** Next.js metadata describing the storefront title and description. */
export const metadata: Metadata = {
    title: 'H404DY — هوديز معمارية ثقيلة من القاهرة',
    description: 'هوديز معمارية ثقيلة من قطن مصري 100% طويل التيلة 450GSM، صُنعت في القاهرة لتدوم سنين.',
};

/**
 * Root layout component rendering the html/body shell.
 * @param children - The active route's page content to render between header and footer.
 * @returns The app-wide RTL document structure with the Redux provider and site chrome.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
    return (
        <html lang="ar" dir="rtl" data-scroll-behavior="smooth">
            <head>
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
                <link
                    href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800;900&family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700&family=Readex+Pro:wght@300;400;500;600;700&family=Space+Grotesk:wght@500;700&display=swap"
                    rel="stylesheet"
                />
            </head>
            <body>
                <StoreProvider>
                    <SiteHeader />
                    {children}
                    {/* <SiteFooter /> */}
                </StoreProvider>
            </body>
        </html>
    );
}
