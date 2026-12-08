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

/** Image path for the black hoodie. */
const BLACK_HOODIE = '/assets/black-hoodie.jpeg';
/** Image path for the green hoodie. */
const GREEN_HOODIE = '/assets/green-hoodie.jpeg';
/** Image path for the yellow hoodie. */
const YELLOW_HOODIE = '/assets/yellow-hoodie.jpeg';
/** Image path for the gray hoodie. */
const GRAY_HOODIE = '/assets/gray-hoodie.jpeg';
/** Image path for the blue hoodie. */
const BLUE_HOODIE = '/assets/blue-hoodie.jpeg';

/** Static bundle definitions (copy, pricing, perks, and imagery) for the offers grid. */
const BUNDLES = [
    {
        id: 'duo-basic',
        tag: 'حزمة الديو الأساسية',
        savings: 'خصم 500 ج.م',
        title: 'باك 2 هودي: الأسود + الرمادي',
        description: 'هودي قطن مصري 100% باللون الأسود مع هودي باللون الرمادي، مريح للشتاء وصُنع في مصر.',
        // perks: ['شحن مجاني فوري لباب البيت', 'إمكانية اختيار مقاس مختلف لكل هودي'],
        perks: [],
        price: '2,950 ج.م',
        originalPrice: '3,450 ج.م',
        cta: 'اطلب الحزمة الآن',
        popular: false,
        components: [
            { productId: 'black-hoodie', colorName: 'Black', size: 'L', quantity: 1 },
            { productId: 'gray-hoodie', colorName: 'Gray', size: 'L', quantity: 1 },
        ],
        images: [
            { src: BLACK_HOODIE, alt: 'هودي أسود' },
            { src: GRAY_HOODIE, alt: 'هودي رمادي' },
        ],
    },
    {
        id: 'trio-winter',
        tag: 'التشكيلة الثلاثية الكاملة',
        savings: 'خصم 700 ج.م',
        title: 'تريو الشتاء: أسود + أخضر + أزرق',
        description: 'ثلاث قطع مريحة للشتاء من القطن المصري 100% باللون الأسود والأخضر والأزرق، صُنعت في مصر.',
        perks: ['شحن مجاني + حقيبة كانفاس H404DY هدية', 'معاينة وقياس عند الباب قبل الاستلام'],
        price: '4,350 ج.م',
        originalPrice: '5,050 ج.م',
        cta: 'اطلب باقة التريو بخصم 700 ج',
        popular: true,
        components: [
            { productId: 'black-hoodie', colorName: 'Black', size: 'L', quantity: 1 },
            { productId: 'green-hoodie', colorName: 'Green', size: 'L', quantity: 1 },
            { productId: 'blue-hoodie', colorName: 'Blue', size: 'L', quantity: 1 },
        ],
        images: [
            { src: BLACK_HOODIE, alt: 'هودي أسود' },
            { src: GREEN_HOODIE, alt: 'هودي أخضر' },
            { src: BLUE_HOODIE, alt: 'هودي أزرق' },
        ],
    },
    {
        id: 'earth-duo',
        tag: 'حزمة الألوان المميزة',
        savings: 'خصم 450 ج.م',
        title: 'باك الألوان المميزة: أصفر + أخضر',
        description: 'هودي أصفر وهودي أخضر من القطن المصري 100%، مريحان للشتاء وصُنعا في مصر.',
        perks: ['شحن مجاني في مصر', 'دفع فوري عبر إنستاباي أو كاش'],
        price: '2,850 ج.م',
        originalPrice: '3,300 ج.م',
        cta: 'اطلب الحزمة الآن',
        popular: false,
        components: [
            { productId: 'yellow-hoodie', colorName: 'Yellow', size: 'L', quantity: 1 },
            { productId: 'green-hoodie', colorName: 'Green', size: 'L', quantity: 1 },
        ],
        images: [
            { src: YELLOW_HOODIE, alt: 'هودي أصفر' },
            { src: GREEN_HOODIE, alt: 'هودي أخضر' },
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
                </div>
            </div>

            <div className="home-bundles-grid">
                {BUNDLES.map((bundle) => (
                    <article key={bundle.id} className={`home-bundle-card${bundle.popular ? ' is-popular' : ''}`}>
                        {bundle.popular && <div className="home-bundle-popular-pill">الأكثر طلباً في مصر</div>}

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
