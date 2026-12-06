/**
 * Featured bundles section ("exclusive offers").
 * Renders three static hoodie bundle cards with imagery, perks, pricing, and a
 * quick-add action for their standalone catalog products.
 */
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShoppingBag } from 'lucide-react';
import { addCartItem } from '@/services/cart';
import { cartLoaded, cartMutationFailed, cartMutationStarted } from '@/store/features/cartSlice';
import { useAppDispatch } from '@/store/hooks';

/** Image path for the black signature hoodie. */
const BLACK_HOODIE = '/assets/H404dy.jpg';
/** Image path for the sand-colored hoodie. */
const SAND_HOODIE = '/assets/sand.jpg';
/** Image path for the olive-colored hoodie. */
const OLIVE_HOODIE = '/assets/oily.jpg';
/** Image path for the slate/navy hoodie. */
const SLATE_HOODIE = '/assets/blue.jpg';

/** Static bundle definitions (copy, pricing, perks, and imagery) for the offers grid. */
const BUNDLES = [
    {
        id: 'duo-basic',
        tag: 'حزمة الديو الأساسية',
        savings: 'خصم 500 ج.م',
        title: 'باك 2 هودي: الفحمي + الرملي',
        description: 'هودي H404DY الأيقوني باللون الكربوني مع هودي بيج صحراوي بتطريز هندسي. 100% قطن مصري 450 جرام.',
        // perks: ['شحن مجاني فوري لباب البيت', 'إمكانية اختيار مقاس مختلف لكل هودي'],
        perks: [],
        price: '2,950 ج.م',
        originalPrice: '3,450 ج.م',
        cta: 'اطلب الحزمة الآن',
        popular: false,
        components: [
            { productId: 'h404dy-iconic-hoodie', colorName: 'Washed Charcoal', size: 'L', quantity: 1 },
            { productId: 'geometric-cube-hoodie', colorName: 'Desert Sand', size: 'L', quantity: 1 },
        ],
        images: [
            { src: BLACK_HOODIE, alt: 'هودي أسود كربوني' },
            { src: SAND_HOODIE, alt: 'هودي بيج رملي' },
        ],
    },
    {
        id: 'trio-winter',
        tag: 'التشكيلة الثلاثية الكاملة',
        savings: 'خصم 700 ج.م',
        title: 'تريو الشتاء: فحمي + زيتي + كحلي',
        description: 'ثلاث قطع متكاملة لخزانتك الشتوية: الهودي الفحمي، الزيتي برسم هندسي إيزومتري، والكحلي الحجري بتيبوغرافي عربي.',
        perks: ['شحن مجاني + حقيبة كانفاس H404DY هدية', 'معاينة وقياس عند الباب قبل الاستلام'],
        price: '4,350 ج.م',
        originalPrice: '5,050 ج.م',
        cta: 'اطلب باقة التريو بخصم 700 ج',
        popular: true,
        components: [
            { productId: 'h404dy-iconic-hoodie', colorName: 'Washed Charcoal', size: 'L', quantity: 1 },
            { productId: 'isometric-grid-hoodie', colorName: 'Olive', size: 'L', quantity: 1 },
            { productId: 'dark-navy-typography-hoodie', colorName: 'Stone Navy', size: 'L', quantity: 1 },
        ],
        images: [
            { src: BLACK_HOODIE, alt: 'هودي أسود' },
            { src: OLIVE_HOODIE, alt: 'هودي زيتي غابات' },
            { src: SLATE_HOODIE, alt: 'هودي كحلي حجري' },
        ],
    },
    {
        id: 'earth-duo',
        tag: 'حزمة الألوان الترابية',
        savings: 'خصم 450 ج.م',
        title: 'باك الألوان الطبيعية: بيج + زيتي',
        description: 'درجات الطبيعة المعمارية: البيج الصحراوي النقي مع الزيتي الغامق برسم المكعبات الهندسية.',
        perks: ['شحن مجاني بالقاهرة والإسكندرية', 'دفع فوري عبر إنستاباي أو كاش'],
        price: '2,850 ج.م',
        originalPrice: '3,300 ج.م',
        cta: 'اطلب الحزمة الآن',
        popular: false,
        components: [
            { productId: 'geometric-cube-hoodie', colorName: 'Desert Sand', size: 'L', quantity: 1 },
            { productId: 'isometric-grid-hoodie', colorName: 'Olive', size: 'L', quantity: 1 },
        ],
        images: [
            { src: SAND_HOODIE, alt: 'هودي بيج' },
            { src: OLIVE_HOODIE, alt: 'هودي زيتي غابات' },
        ],
    },
];

/**
 * Renders the bundle offers section, including the "popular" highlight card.
 * @returns The featured bundles UI.
 */
export default function HomeFeatured() {
    const dispatch = useAppDispatch();
    const router = useRouter();
    const [addingBundleId, setAddingBundleId] = useState<string | null>(null);
    const [addError, setAddError] = useState('');

    async function addBundleToCart(bundle: (typeof BUNDLES)[number]) {
        if (addingBundleId) return;

        setAddingBundleId(bundle.id);
        setAddError('');
        dispatch(cartMutationStarted());

        let addedCount = 0;
        try {
            for (const component of bundle.components) {
                const cart = await addCartItem(component);
                dispatch(cartLoaded(cart));
                addedCount += 1;
            }
            router.push('/checkout');
        } catch (reason) {
            const message = reason instanceof Error ? reason.message : 'تعذرت إضافة الحزمة إلى الحقيبة.';
            const failureMessage = addedCount > 0
                ? `تعذرت إضافة الحزمة كاملة. تمت إضافة ${addedCount} من ${bundle.components.length} منتجات؛ راجع الحقيبة قبل المحاولة مرة أخرى. ${message}`
                : message;
            dispatch(cartMutationFailed(failureMessage));
            setAddError(failureMessage);
        } finally {
            setAddingBundleId(null);
        }
    }

    return (
        <section className="home-section" id="bundles">
            <div className="home-section-header">
                <div>
                    <div className="home-section-badge">وفر حتى 700 ج.م</div>
                    <h2>عروض حصرية وحزم الهوديز</h2>
                    {/* <p className="home-section-subtitle">اختر باقتك المفضلة من الهوديز الثقيلة بخصم فوري مع الشحن المجاني</p> */}
                </div>
                {/* <span className="home-section-aside">توصيل مجاني + كاش / إنستاباي</span> */}
            </div>

            <div className="home-bundles-grid">
                {BUNDLES.map((bundle) => (
                    <article key={bundle.id} className={`home-bundle-card${bundle.popular ? ' is-popular' : ''}`}>
                        {bundle.popular && <div className="home-bundle-popular-pill">الأكثر طلباً بالقاهرة</div>}

                        <div>
                            <div className="home-bundle-top">
                                <span className="home-bundle-tag">{bundle.tag}</span>
                                <span className="home-bundle-save">{bundle.savings}</span>
                            </div>

                            <div className={`home-bundle-thumbs cols-${bundle.images.length}`}>
                                {bundle.images.map((image) => (
                                    <div className="home-bundle-thumb" key={image.alt}>
                                        <img src={image.src} alt={image.alt} loading="lazy" />
                                    </div>
                                ))}
                            </div>

                            <h3>{bundle.title}</h3>
                            <p className="home-bundle-desc">{bundle.description}</p>

                            {/* <div className="home-bundle-perks">
                                {bundle.perks.map((perk) => (
                                    <div className="home-bundle-perk" key={perk}>
                                        <Check size={15} strokeWidth={2.4} aria-hidden="true" />
                                        <span>{perk}</span>
                                    </div>
                                ))}
                            </div> */}
                        </div>

                        <div className="home-bundle-footer">
                            <div className="home-bundle-price-row">
                                <span className="home-bundle-price">{bundle.price}</span>
                                <span className="home-bundle-old-price">{bundle.originalPrice}</span>
                            </div>
                            <button
                                className="home-bundle-cta"
                                type="button"
                                disabled={addingBundleId !== null}
                                onClick={() => void addBundleToCart(bundle)}
                            >
                                <span>{bundle.cta}</span>
                                <ShoppingBag size={18} aria-hidden="true" />
                            </button>
                        </div>
                    </article>
                ))}
            </div>
            {addError && <p className="home-load-error" role="alert">{addError}</p>}
        </section>
    );
}
