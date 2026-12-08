'use client';

/**
 * Dedicated offers landing page replicating the 6-section layout of the
 * offers design reference using the store's design tokens, real 5-hoodie
 * catalog products, and two cart actions (checkout or continue shopping).
 */

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ShoppingBag } from 'lucide-react';
import { OFFER_SIZES, type OfferBundle, type OfferSize } from '@/lib/offers';
import { addCartItem } from '@/services/cart';
import { cartLoaded, cartMutationFailed, cartMutationStarted } from '@/store/features/cartSlice';
import { useAppDispatch } from '@/store/hooks';

const GUARANTEES = [
    { title: 'القياس عند الباب', subtitle: 'جرّب كل قطعة قبل الاستلام' },
    { title: 'كاش أو دفع إلكتروني', subtitle: 'ادفع بالطريقة التي تناسبك' },
    { title: 'استبدال المقاس', subtitle: 'خلال 14 يوماً' },
    { title: 'قطن مصري 100%', subtitle: 'بدون أي بوليستر' },
];

const FAQS = [
    { q: 'هل يمكنني قياس الهودي قبل الدفع؟', a: 'نعم، تقيس القطع عند الباب قبل الاستلام.' },
    { q: 'ماذا لو لم يناسبني المقاس؟', a: 'يمكنك استبدال المقاس خلال 14 يوماً.' },
    { q: 'ما طرق الدفع المتاحة؟', a: 'كاش عند الاستلام أو الدفع الإلكتروني عبر باي موب.' },
];

type SubmitAction = 'checkout' | 'continue';

interface OfferLandingProps {
    offer: OfferBundle;
}

export default function OfferLanding({ offer }: OfferLandingProps) {
    const dispatch = useAppDispatch();
    const router = useRouter();
    const [selectedSizes, setSelectedSizes] = useState<Record<string, OfferSize>>({});
    const [openFaq, setOpenFaq] = useState<number>(0);
    const [pendingAction, setPendingAction] = useState<SubmitAction | null>(null);
    const [addError, setAddError] = useState('');

    const pickedCount = offer.components.filter((item) => Boolean(selectedSizes[item.productId])).length;
    const remaining = offer.components.length - pickedCount;
    const allSizesSelected = remaining === 0;
    const isSubmitting = pendingAction !== null;

    function pickSize(productId: string, size: OfferSize) {
        setSelectedSizes((prev) => ({ ...prev, [productId]: size }));
    }

    async function handleAddOffer(action: SubmitAction) {
        if (!allSizesSelected || isSubmitting) return;

        setPendingAction(action);
        setAddError('');
        dispatch(cartMutationStarted());

        let addedCount = 0;
        try {
            for (const component of offer.components) {
                const size = selectedSizes[component.productId];
                const cart = await addCartItem({
                    productId: component.productId,
                    colorName: component.colorName,
                    size,
                    quantity: component.quantity,
                });
                dispatch(cartLoaded(cart));
                addedCount += 1;
            }
            router.push(action === 'checkout' ? '/checkout' : '/products');
        } catch (reason) {
            const message = reason instanceof Error ? reason.message : 'تعذرت إضافة العرض إلى السلة.';
            const failureMessage = addedCount > 0 ? `تعذرت إضافة العرض كاملاً. تمت إضافة ${addedCount} من ${offer.components.length} منتجات؛ راجع السلة قبل المحاولة مرة أخرى. ${message}` : message;
            dispatch(cartMutationFailed(failureMessage));
            setAddError(failureMessage);
        } finally {
            setPendingAction(null);
        }
    }

    return (
        <main className="offer-landing-page">
            <div className="offer-landing-topbar">
                <Link className="offer-landing-back" href="/#bundles">
                    العودة لكل العروض
                </Link>
            </div>

            <section className="offer-landing-hero">
                <div className="offer-landing-hero-copy">
                    <span className="offer-landing-badge">{offer.badgeLabel}</span>
                    <h1>{offer.heroHeadline}</h1>
                    <p className="offer-landing-hero-desc">{offer.heroDescription}</p>
                    <div className="offer-landing-price-row">
                        <span className="offer-landing-price">{offer.price}</span>
                        <del className="offer-landing-old-price">{offer.originalPrice}</del>
                    </div>
                    <a className="offer-landing-hero-cta" href="#order">
                        <span>اختر المقاسات واطلب العرض</span>
                        <ArrowLeft size={18} aria-hidden="true" />
                    </a>
                    <span className="offer-landing-pay-note">الدفع كاش عند الاستلام أو عبر باي موب / إنستاباي</span>
                </div>

                <div className="offer-landing-hero-gallery">
                    {offer.components.map((item) => (
                        <div className="offer-landing-gallery-item" key={item.productId}>
                            <div className="offer-landing-gallery-frame" style={{ height: `${item.heightPx}px` }}>
                                <img src={item.image} alt={item.imageAlt} />
                            </div>
                            <span className="offer-landing-gallery-name">{item.nameAr}</span>
                        </div>
                    ))}
                </div>
            </section>

            <section className="offer-landing-guarantees" aria-label="ضمانات الطلب">
                <div className="offer-landing-guarantees-inner">
                    {GUARANTEES.map((g) => (
                        <div className="offer-landing-guarantee-item" key={g.title}>
                            <div className="offer-landing-guarantee-title">{g.title}</div>
                            <div className="offer-landing-guarantee-sub">{g.subtitle}</div>
                        </div>
                    ))}
                </div>
            </section>

            <section className="offer-landing-contents">
                <h2>ما بداخل العرض</h2>
                <p className="offer-landing-contents-sub">اختر المقاس لكل قطعة.</p>

                <div className="offer-landing-cards">
                    {offer.components.map((item) => {
                        const selected = selectedSizes[item.productId];
                        return (
                            <article className="offer-landing-card" key={item.productId}>
                                <div className="offer-landing-card-media">
                                    <img src={item.image} alt={item.imageAlt} loading="lazy" />
                                    <div className="offer-landing-card-overlay">
                                        <span>{item.nameAr}</span>
                                    </div>
                                </div>
                                <div className="offer-landing-card-body">
                                    <p className="offer-landing-card-note">{item.noteAr}</p>
                                    <div className="offer-landing-size-row" role="group" aria-label={`مقاس ${item.nameAr}`}>
                                        {OFFER_SIZES.map((size) => {
                                            const active = selected === size;
                                            return (
                                                <button
                                                    key={size}
                                                    type="button"
                                                    className={`offer-landing-size-btn${active ? ' is-selected' : ''}`}
                                                    aria-pressed={active}
                                                    onClick={() => pickSize(item.productId, size)}
                                                >
                                                    {size}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <span className="offer-landing-chosen">{selected ? `المقاس ${selected}` : 'لم يتم الاختيار'}</span>
                                </div>
                            </article>
                        );
                    })}
                </div>
            </section>

            <section id="order" className="offer-landing-order">
                <div className="offer-landing-order-inner">
                    <div className="offer-landing-summary">
                        <h2>ملخص طلبك</h2>
                        {offer.components.map((item) => {
                            const selected = selectedSizes[item.productId];
                            return (
                                <div className="offer-landing-summary-line" key={item.productId}>
                                    <span>{item.nameAr}</span>
                                    <span className="offer-landing-summary-size">{selected ? `المقاس ${selected}` : 'لم يتم الاختيار'}</span>
                                </div>
                            );
                        })}
                        <div className="offer-landing-summary-meta">
                            <span>قبل الخصم</span>
                            <del>{offer.originalPrice}</del>
                        </div>
                        <div className="offer-landing-summary-save">
                            <span>خصم العرض</span>
                            <span>−{offer.savingsAmount}</span>
                        </div>
                        <div className="offer-landing-summary-total">
                            <span>الإجمالي</span>
                            <span>{offer.price}</span>
                        </div>
                        <span className="offer-landing-shipping-note">رسوم التوصيل: تُحسب عند إتمام الطلب</span>
                    </div>

                    <div className="offer-landing-actions-panel">
                        <h2>أكمل طلبك</h2>
                        {!allSizesSelected && (
                            <p className="offer-landing-remaining" role="status">
                                اختر مقاس كل قطعة ({remaining} متبقية)
                            </p>
                        )}
                        <div className="offer-landing-action-buttons">
                            <button type="button" className="offer-landing-btn-primary" disabled={!allSizesSelected || isSubmitting} onClick={() => void handleAddOffer('checkout')}>
                                <ShoppingBag size={18} aria-hidden="true" />
                                <span>{pendingAction === 'checkout' ? 'جاري الإضافة والتوجه للدفع...' : 'إضافة للسلة وإتمام الطلب'}</span>
                            </button>
                            <button type="button" className="offer-landing-btn-secondary" disabled={!allSizesSelected || isSubmitting} onClick={() => void handleAddOffer('continue')}>
                                <span>{pendingAction === 'continue' ? 'جاري الإضافة للسلة...' : 'إضافة للسلة ومتابعة التسوق'}</span>
                            </button>
                        </div>
                        {addError && (
                            <p className="offer-landing-error" role="alert">
                                {addError}
                            </p>
                        )}
                        <span className="offer-landing-policy-note">تقيس القطع عند الباب قبل الاستلام، ويمكنك استبدال المقاس خلال 14 يوماً.</span>
                    </div>
                </div>
            </section>

            <section className="offer-landing-faq">
                <h2>أسئلة سريعة</h2>
                {FAQS.map((faq, index) => {
                    const isOpen = openFaq === index;
                    return (
                        <div className="offer-landing-faq-item" key={faq.q}>
                            <button type="button" className="offer-landing-faq-trigger" aria-expanded={isOpen} onClick={() => setOpenFaq(isOpen ? -1 : index)}>
                                <span>{faq.q}</span>
                                <span className="offer-landing-faq-sign">{isOpen ? '−' : '+'}</span>
                            </button>
                            {isOpen && <p className="offer-landing-faq-answer">{faq.a}</p>}
                        </div>
                    );
                })}
            </section>

            {/*<div className="offer-landing-sticky-bar">
                <span className="offer-landing-sticky-title">
                    {offer.shortTitle} · {offer.price}
                </span>
                <a className="offer-landing-sticky-cta" href="#order">
                    اطلب الآن
                </a>
            </div>*/}
        </main>
    );
}
