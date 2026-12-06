'use client';

/**
 * Storefront home page.
 * Runs a catalog health check on mount to drive the product section's
 * loading/ready/failed states, and composes the marketing sections in order.
 */
import { useEffect, useState } from 'react';
import { ApiError } from '@/services/api';
import FloatingContact from '@/components/FloatingContact';
import { getHomeCatalog, type HomeCatalog } from './services/home';
import HomeCollectionBand from './components/HomeCollectionBand';
import HomeDetailsSection from './components/HomeDetailsSection';
import HomeFeatured from './components/HomeFeatured';
import HomeHero from './components/HomeHero';
import HomeProductSection from './components/HomeProductSection';

/** Lifecycle state for the home catalog health check. */
type LoadState = 'loading' | 'ready' | 'failed';

/**
 * Home route component.
 * Fetches the home catalog once per retry attempt and renders the hero,
 * bundles, collection band, product catalog, reviews, and floating contact.
 * @returns The composed landing page UI.
 */
export default function Page() {
    const [loadState, setLoadState] = useState<LoadState>('loading');
    const [errorMessage, setErrorMessage] = useState('');
    const [catalog, setCatalog] = useState<HomeCatalog | null>(null);
    const [retryToken, setRetryToken] = useState(0);

    useEffect(() => {
        let active = true;
        setLoadState('loading');
        setErrorMessage('');
        setCatalog(null);

        getHomeCatalog()
            .then((data) => {
                if (!active) return;
                setCatalog(data);
                setLoadState('ready');
            })
            .catch((error: unknown) => {
                if (!active) return;
                setCatalog(null);
                setErrorMessage(
                    error instanceof ApiError && error.status === 501 ? 'خدمة عرض المنتجات غير متاحة حالياً. حاول مرة أخرى لاحقاً.' : 'تعذر تحميل بيانات المتجر حالياً. تحقق من اتصالك وحاول مرة أخرى.',
                );
                setLoadState('failed');
            });

        return () => {
            active = false;
        };
    }, [retryToken]);

    return (
        <main className="home-page">
            <HomeHero />
            <HomeFeatured />
            {/* <HomeCollectionBand /> */}
            <HomeProductSection
                products={catalog?.products ?? []}
                categories={catalog?.categories ?? []}
                loadState={loadState}
                errorMessage={errorMessage}
                onRetry={() => setRetryToken((token) => token + 1)}
            />
            <HomeDetailsSection />
            <FloatingContact />
        </main>
    );
}
