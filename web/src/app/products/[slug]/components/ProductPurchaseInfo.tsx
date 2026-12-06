'use client';

/**
 * Product purchase panel.
 * Renders pricing, color and size selection, an inline fit calculator with a
 * dimension table, quantity controls, cart/InstaPay CTAs, guarantees, and
 * expandable product/shipping accordions. Purely controlled by parent props.
 */

import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Minus, Plus, RefreshCw, Ruler, Shirt, ShoppingBag, SlidersHorizontal, Star, Truck, Zap } from 'lucide-react';
import type { Product } from '@/types/catalog';
import { calculateSizeRecommendation, GARMENT_DIMENSIONS, PDP_VARIANTS, type FitPreference } from './fitCalculator';

/**
 * Props for {@link ProductPurchaseInfo}.
 * Fully controlled: every input value and change handler comes from the parent.
 */
interface ProductPurchaseInfoProps {
    product: Product;
    colorIndex: number;
    size: string;
    quantity: number;
    height: number;
    weight: number;
    fit: FitPreference;
    adding: boolean;
    added: boolean;
    error: string;
    onColorChange: (index: number) => void;
    onSizeChange: (size: string) => void;
    onQuantityChange: (delta: number) => void;
    onHeightChange: (value: number) => void;
    onWeightChange: (value: number) => void;
    onFitChange: (value: FitPreference) => void;
    onOpenSizeDrawer: () => void;
    onAddToCart: () => void;
}

/**
 * Renders the complete purchase column with local accordion and notice state.
 * Derives the active variant, dimensions, recommendation, and pricing from props,
 * and notifies the parent for selection and cart actions.
 *
 * @param props Product data, current selections, and change/cart callbacks.
 * @param props.product Product being purchased.
 * @param props.colorIndex Index of the selected color variant.
 * @param props.size Selected garment size.
 * @param props.quantity Selected quantity.
 * @param props.height Body height in centimeters.
 * @param props.weight Body weight in kilograms.
 * @param props.fit Preferred fit style.
 * @param props.adding Whether an add-to-cart request is in flight.
 * @param props.added Whether the recent add-to-cart succeeded.
 * @param props.error Error message to display, if any.
 * @param props.onColorChange Selects a color variant by index.
 * @param props.onSizeChange Selects a garment size.
 * @param props.onQuantityChange Adjusts quantity by a delta.
 * @param props.onHeightChange Updates body height.
 * @param props.onWeightChange Updates body weight.
 * @param props.onFitChange Updates the fit preference.
 * @param props.onOpenSizeDrawer Opens the size guide drawer.
 * @param props.onAddToCart Adds the current selection to the cart.
 * @returns The purchase info section.
 */
export default function ProductPurchaseInfo({
    product,
    colorIndex,
    size,
    quantity,
    height,
    weight,
    fit,
    adding,
    added,
    error,
    onColorChange,
    onSizeChange,
    onQuantityChange,
    onHeightChange,
    onWeightChange,
    onFitChange,
    onOpenSizeDrawer,
    onAddToCart,
}: ProductPurchaseInfoProps) {
    const [openAccordions, setOpenAccordions] = useState<Record<string, boolean>>({
        desc: false,
        fab: false,
        care: false,
        ship: false,
    });
    const [instapayNotice, setInstapayNotice] = useState(false);

    const activeVariant = PDP_VARIANTS[colorIndex] ?? PDP_VARIANTS[0];
    const activeDim = GARMENT_DIMENSIONS.find((item) => item.size === size) ?? GARMENT_DIMENSIONS[2];
    const recommendation = calculateSizeRecommendation(height, weight, fit);
    const unitPrice = product.price > 0 ? product.price : 1850;
    const oldPrice = product.originalPrice > unitPrice ? product.originalPrice : 2100;
    const savings = Math.max(0, oldPrice - unitPrice);
    const totalPrice = unitPrice * quantity;

    /**
     * Toggles one accordion panel open or closed.
     *
     * @param key Accordion identifier (`desc`, `fab`, `care`, or `ship`).
     */
    function toggleAccordion(key: string) {
        setOpenAccordions((prev) => ({ ...prev, [key]: !prev[key] }));
    }

    return (
        <section className="pdp-purchase-col">
            <div className="pdp-title-block">
                <div className="pdp-title-meta">
                    {/* <span className="pdp-edition-pill">إصدار الشتاء المحدود</span> */}
                    <div className="pdp-rating-inline">
                        <div className="pdp-stars" aria-label="تقييم 4.9 من 5">
                            {Array.from({ length: 5 }, (_, idx) => (
                                <Star key={idx} size={14} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                            ))}
                        </div>
                        <span style={{ fontWeight: 700, fontSize: '0.75rem' }}>4.9</span>
                        <a className="pdp-rating-link" href="#reviews-anchor">
                            (128 تقييم)
                        </a>
                    </div>
                </div>

                <h1 className="pdp-title">{product.nameAr}</h1>

                <div className="pdp-price-row">
                    <span className="pdp-price-current">{unitPrice.toLocaleString('ar-EG')} ج.م</span>
                    {oldPrice > unitPrice && <span className="pdp-price-old">{oldPrice.toLocaleString('ar-EG')} ج.م</span>}
                    {savings > 0 && <span className="pdp-save-pill">وفر {savings.toLocaleString('ar-EG')} ج.م لفترة محدودة</span>}
                </div>
                {/* <p className="pdp-tax-note">السعر شامل ضريبة القيمة المضافة. شحن فوري من مستودعاتنا المركزية بالقاهرة.</p> */}
            </div>

            {/* Color selection */}
            <div className="pdp-block">
                <div className="pdp-block-head">
                    <span style={{ color: 'var(--primary)', fontWeight: 600 }}>
                        اللون المختار: <strong style={{ color: 'var(--secondary)' }}>{activeVariant.name}</strong>
                    </span>
                    {/* <span style={{ color: 'var(--outline)' }}>صباغة طبيعية ناعمة غير مسببة للتحسس</span> */}
                </div>
                <div className="pdp-color-list">
                    {PDP_VARIANTS.map((variant, index) => (
                        <button
                            key={variant.key}
                            type="button"
                            title={variant.name}
                            aria-label={variant.name}
                            aria-pressed={index === colorIndex}
                            className={`pdp-color-btn${index === colorIndex ? ' is-active' : ''}`}
                            style={{ backgroundColor: variant.hex }}
                            onClick={() => onColorChange(index)}
                        >
                            {index === colorIndex && <Check size={15} strokeWidth={2.5} aria-hidden="true" />}
                        </button>
                    ))}
                </div>
            </div>

            {/* Size selection */}
            <div className="pdp-block">
                <div className="pdp-block-head">
                    {/* <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 600, color: 'var(--primary)' }}>المقاس المتوفر:</span>
                        <span className="pdp-edition-pill" style={{ fontSize: '11px' }}>
                            قصّة بوكسي واسعة (Boxy Drape)
                        </span>
                    </div> */}
                    {/* <button type="button" className="pdp-size-drawer-trigger" onClick={onOpenSizeDrawer}>
            <Ruler size={16} aria-hidden="true" />
            <span>دليل ومساعد المقاسات التفاعلي</span>
          </button> */}
                </div>

                <div className="pdp-size-grid">
                    {GARMENT_DIMENSIONS.map((dim) => {
                        const isActive = size === dim.size;
                        const stockClass = dim.disabled ? 'is-out' : isActive ? 'is-active-note' : dim.stockKind === 'ok' ? 'is-ok' : 'is-low';
                        return (
                            <button
                                key={dim.size}
                                type="button"
                                disabled={dim.disabled}
                                aria-pressed={isActive}
                                className={`pdp-size-btn${isActive ? ' is-active' : ''}`}
                                onClick={() => onSizeChange(dim.size)}
                            >
                                <div className="pdp-size-btn-top">
                                    <span style={dim.disabled ? { textDecoration: 'line-through', color: 'var(--outline)' } : undefined}>
                                        {dim.label} - {dim.labelAr}
                                    </span>
                                    <span className="pdp-size-width">{dim.flatChest}</span>
                                </div>
                                {/* <span className={`pdp-size-stock ${stockClass}`}>{dim.stockNote}</span> */}
                            </button>
                        );
                    })}
                </div>

                {/* <div className="pdp-variant-summary">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span className="pdp-stock-dot" aria-hidden="true" />
                        <span style={{ color: 'var(--on-surface-variant)' }}>
                            الخيار الحالي:{' '}
                            <strong style={{ color: 'var(--primary)' }}>
                                {activeVariant.name} / مقاس {activeDim.size} — {activeDim.stockNote}
                            </strong>
                        </span>
                    </div>
                    <span style={{ fontSize: '11px', color: 'var(--secondary)', fontWeight: 500 }}>إعادة توفير XL قريباً</span>
                </div> */}
            </div>

            {/* Inline Fit Calculator & Dimension Table */}
            <div className="pdp-calc-card">
                <div className="pdp-calc-head">
                    <div className="pdp-calc-title">
                        <SlidersHorizontal size={18} aria-hidden="true" />
                        <h3>احسب مقاسك</h3>
                    </div>
                    {/* <span className="pdp-edition-pill" style={{ fontSize: '10px' }}>
                        مبني على قياسات الجسم المصرية
                    </span> */}
                </div>

                <div className="pdp-calc-inputs">
                    <div>
                        <label htmlFor="calc-height">الطول (سم):</label>
                        <input id="calc-height" type="number" min={150} max={205} value={height} onChange={(event) => onHeightChange(Number(event.target.value))} />
                    </div>
                    <div>
                        <label htmlFor="calc-weight">الوزن (كجم):</label>
                        <input id="calc-weight" type="number" min={50} max={130} value={weight} onChange={(event) => onWeightChange(Number(event.target.value))} />
                    </div>
                    <div>
                        <label htmlFor="calc-fit">طريقة اللبس المفضلة:</label>
                        <select id="calc-fit" value={fit} onChange={(event) => onFitChange(event.target.value as FitPreference)}>
                            <option value="boxy">واسعة مريحة</option>
                            <option value="regular">عادية ملائمة</option>
                            <option value="oversized">أوفرسايز واسع جداً</option>
                        </select>
                    </div>
                </div>

                <div className="pdp-calc-result">
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)' }}>المقاس الموصى به لك:</span>
                            <span className="pdp-calc-badge" data-testid="calc-size-badge">
                                مقاس {recommendation.size}
                            </span>
                        </div>
                        {/* <p className="pdp-calc-reason">{recommendation.reasoning}</p> */}
                    </div>
                    {/* <button
                        type="button"
                        className="pdp-size-drawer-trigger"
                        style={{ color: 'var(--primary)', textDecoration: 'underline', fontSize: '11px', flexShrink: 0 }}
                        onClick={onOpenSizeDrawer}
                    >
                        عرض جدول المقاسات الكامل
                    </button> */}
                </div>

                <div className="pdp-table-wrap">
                    <table className="pdp-dim-table">
                        <thead>
                            <tr>
                                <th>المقاس</th>
                                <th>محيط الصدر</th>
                                <th>عرض الصدر مسطح</th>
                                <th>طول الهودي</th>
                                <th>نزول الكتف</th>
                                <th>طول الكم</th>
                            </tr>
                        </thead>
                        <tbody>
                            {GARMENT_DIMENSIONS.map((row) => (
                                <tr key={row.size} className={row.disabled ? 'is-out' : row.size === size ? 'is-highlighted' : undefined}>
                                    <td>
                                        <strong>
                                            {row.size}
                                            {row.disabled ? ' (نفد)' : row.size === size ? ' (المختار)' : ''}
                                        </strong>
                                    </td>
                                    <td>{row.chest}</td>
                                    <td>{row.flatChest}</td>
                                    <td>{row.length}</td>
                                    <td>{row.shoulder}</td>
                                    <td>{row.sleeve}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Quantity & CTAs */}
            <div className="pdp-cta-group">
                <div className="pdp-bag-row">
                    <div className="pdp-qty-stepper">
                        <button type="button" aria-label="زيادة الكمية" onClick={() => onQuantityChange(1)}>
                            <Plus size={16} aria-hidden="true" />
                        </button>
                        <span data-testid="qty-counter">{quantity}</span>
                        <button type="button" aria-label="تقليل الكمية" onClick={() => onQuantityChange(-1)}>
                            <Minus size={16} aria-hidden="true" />
                        </button>
                    </div>

                    <button type="button" className={`pdp-add-btn${added ? ' is-added' : ''}`} disabled={product.inStock === false || adding || !size} onClick={onAddToCart}>
                        <ShoppingBag size={18} aria-hidden="true" />
                        <span>{adding ? 'جارٍ الإضافة…' : added ? `تمت الإضافة بنجاح (${quantity} × مقاس ${size}) ✓` : `أضف إلى العربة — ${totalPrice.toLocaleString('ar-EG')} ج.م`}</span>
                    </button>
                </div>

                {/* <button type="button" className="pdp-instapay-btn" onClick={() => setInstapayNotice(true)}>
                    <Zap size={17} aria-hidden="true" />
                    <span>طلب فوري ودفع مباشر عبر تطبيق إنستاباي InstaPay</span>
                </button> */}

                {instapayNotice && (
                    <p className="pdp-tax-note" role="status" style={{ color: 'var(--secondary)', fontWeight: 600 }}>
                        يمكنك اختيار الدفع عبر إنستاباي عند إتمام الطلب في صفحة الدفع بقيمة {totalPrice.toLocaleString('ar-EG')} ج.م.
                    </p>
                )}
                {error && (
                    <p className="inline-error" role="alert">
                        {error}
                    </p>
                )}
            </div>

            {/* Trust & Guarantees */}
            <div className="pdp-guarantees-box">
                <div className="pdp-guarantee-line is-strong">
                    <Shirt size={17} aria-hidden="true" />
                    <span>ميزة المعاينة والقياس عند باب البيت قبل دفع المبلغ لمندوب الشحن</span>
                </div>
                <div className="pdp-guarantee-line">
                    <Truck size={17} aria-hidden="true" />
                    <span>شحن فوري خلال 24 ساعة للقاهرة والجيزة، و48 ساعة لجميع المحافظات</span>
                </div>
                <div className="pdp-guarantee-line">
                    <RefreshCw size={17} aria-hidden="true" />
                    <span>استبدال مجاني وسريع للمقاس عند باب منزلك خلال 14 يوماً</span>
                </div>
            </div>

            {/* Accordions */}
            <div className="pdp-accordions">
                <div className="pdp-acc-item">
                    <button type="button" className="pdp-acc-trigger" aria-expanded={openAccordions.desc} onClick={() => toggleAccordion('desc')}>
                        <span>المواصفات الفنية وقصّة الهودي</span>
                        {openAccordions.desc ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
                    </button>
                    {openAccordions.desc && (
                        <div className="pdp-acc-body">
                            <p>صُمم هذا الهودي ليعكس أحدث التوجهات العصرية بقصّة بوكسي واسعة ذات خطوط هندسية مدروسة، مع أكتاف منسدلة وثبات فائق للنسيج يمنع الالتصاق بالجسم.</p>
                            <ul>
                                <li>خياطة معمارية مزدوجة مقواة لضمان المتانة وتحمل الاستخدام اليومي لسنوات</li>
                                <li>كابيشون مزدوج الطبقات يقف بثبات وأناقة دون الحاجة لأربطة أو حبال مزعجة</li>
                                <li>أساور وأطراف مطاطية مرنة ذات ذاكرة تحتفظ بقوامها دون ترهل مع الغسيل</li>
                                <li>صباغة طبيعية ناعمة غير مسببة للحساسية تحافظ على ثبات اللون</li>
                            </ul>
                        </div>
                    )}
                </div>

                <div className="pdp-acc-item">
                    <button type="button" className="pdp-acc-trigger" aria-expanded={openAccordions.fab} onClick={() => toggleAccordion('fab')}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <span>مصفوفة النسيج والقطن المصري الأصيل</span>
                            <span className="pdp-edition-pill" style={{ fontSize: '10px' }}>
                                100% قطن جيزة
                            </span>
                        </div>
                        {openAccordions.fab ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
                    </button>
                    {openAccordions.fab && (
                        <div className="pdp-acc-body">
                            <p>
                                مغزول ومصنوع من أجود خيوط القطن المصري طويل التيلة بمحلة الكبرى. نستخدم نسيج الفرنش تيري الفرنسي غير المصقول بوزن فائق 450 جراماً لكل متر مربع لمنحك دقة الدفء والتهوية
                                الطبيعية.
                            </p>
                            <div className="pdp-fabric-matrix">
                                <div>
                                    <span>التركيب</span>
                                    <strong>100% قطن مصري نقي</strong>
                                </div>
                                <div>
                                    <span>وزن القماش</span>
                                    <strong>450 GSM فرنش تيري ثقيل</strong>
                                </div>
                                <div>
                                    <span>نسبة المرونة</span>
                                    <strong>ميكانيكية طبيعية (0% بوليستر)</strong>
                                </div>
                                <div>
                                    <span>كثافة النسيج</span>
                                    <strong>معتم 100% لا يشف إطلاقاً</strong>
                                </div>
                                <div>
                                    <span>نسبة الانكماش</span>
                                    <strong>أقل من 1.5% (مغسول مسبقاً)</strong>
                                </div>
                                <div>
                                    <span>التهوية</span>
                                    <strong>حلقات قطنية طبيعية فائقة النعومة</strong>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="pdp-acc-item">
                    <button type="button" className="pdp-acc-trigger" aria-expanded={openAccordions.care} onClick={() => toggleAccordion('care')}>
                        <span>إرشادات الغسيل والعناية بالقطعة</span>
                        {openAccordions.care ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
                    </button>
                    {openAccordions.care && (
                        <div className="pdp-acc-body">
                            <p>
                                يغسل في الغسالة بماء بارد (30 درجة مئوية) مقلوباً على الوجه الداخلي مع ألوان مماثلة. لا يستخدم المجفف الآلي، ويفرد ليجف بعيداً عن أشعة الشمس المباشرة للحفاظ على ثبات
                                الصبغة والقصّة.
                            </p>
                        </div>
                    )}
                </div>

                <div className="pdp-acc-item">
                    <button type="button" className="pdp-acc-trigger" aria-expanded={openAccordions.ship} onClick={() => toggleAccordion('ship')}>
                        <span>الشحن، إنستاباي والاستبدال عند الباب</span>
                        {openAccordions.ship ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
                    </button>
                    {openAccordions.ship && (
                        <div className="pdp-acc-body">
                            <p>
                                <strong>القاهرة الكبرى والجيزة:</strong> توصيل خلال 24 ساعة عمل (مجاناً للطلبات فوق 1,500 ج.م).
                            </p>
                            <p>
                                <strong>الإسكندرية ومحافظات الدلتا والقناة:</strong> من يومين إلى 3 أيام عمل.
                            </p>
                            <p>
                                <strong>الصعيد ومحافظات البحر الأحمر:</strong> من 3 إلى 4 أيام عمل.
                            </p>
                            <p>
                                <strong>معاينة المقاس:</strong> يحق لك تجربة وقياس الهودي أثناء تواجد مندوب الشحن قبل سداد قيمة الطلب.
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </section>
    );
}
