/**
 * Checkout order-summary sidebar.
 * Lists cart line items and totals, shows submission errors, renders the submit
 * button bound to the surrounding form, and offers a WhatsApp help card.
 */
import { ArrowLeft, CheckCircle2, Lock, MessageSquare, ShieldCheck } from 'lucide-react';
import type { Cart } from '@/types/cart';

/** Props for the checkout summary. */
interface CheckoutSummaryProps {
    cart: Cart;
    error: string;
    submitting: boolean;
}

/**
 * Renders the checkout summary and submit controls.
 * @param cart - Cart contents and totals to summarize.
 * @param error - Submission error message to display, if any.
 * @param submitting - Whether an order is being placed, disabling the submit button.
 * @returns The checkout summary aside and support card.
 */
export default function CheckoutSummary({ cart, error, submitting }: CheckoutSummaryProps) {
    return (
        <>
            <aside className="checkout-summary">
                <div className="checkout-summary-head">
                    <h2>ملخص السلة والطلب</h2>
                    <span className="checkout-summary-count">{cart.totalItems.toLocaleString('ar-EG')} قطع</span>
                </div>

                <div className="checkout-summary-items">
                    {cart.items.map((item) => (
                        <div className="checkout-summary-item" key={item.itemKey}>
                            <div className="checkout-summary-media">
                                <img src={item.product.image} alt={item.product.imageAlt} />
                                <span className="checkout-summary-qty">×{item.quantity.toLocaleString('ar-EG')}</span>
                            </div>
                            <div className="checkout-summary-item-body">
                                <div className="checkout-summary-item-head">
                                    <h3>{item.product.nameAr}</h3>
                                    <strong>{item.lineTotal.toLocaleString('ar-EG')} ج.م</strong>
                                </div>
                                <p>اللون: {item.selectedColor.nameAr}</p>
                                <div className="checkout-summary-chips">
                                    <span>المقاس: {item.selectedSize}</span>
                                    <span>الكمية: {item.quantity.toLocaleString('ar-EG')}</span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="checkout-summary-rows">
                    <div className="checkout-summary-row">
                        <span>المجموع الفرعي للمنتجات</span>
                        <span className="is-strong">{cart.subtotal.toLocaleString('ar-EG')} ج.م</span>
                    </div>
                    <div className="checkout-summary-row">
                        <span>مصاريف الشحن والتوصيل</span>
                        <span className="checkout-summary-free">مجاناً بالكامل</span>
                    </div>
                    {/* <div className="checkout-summary-row checkout-summary-vat">
            <span>ضريبة القيمة المضافة (14%)</span>
            <span>شاملة في الأسعار</span>
          </div> */}
                </div>

                <div className="checkout-summary-total">
                    <div>
                        <span className="checkout-summary-total-label">المبلغ الإجمالي للدفع</span>
                        {/* <span className="checkout-summary-total-note">شامل التوصيل والضرائب</span> */}
                    </div>
                    <strong>{cart.subtotal.toLocaleString('ar-EG')} ج.م</strong>
                </div>

                {error && (
                    <p className="inline-error" role="alert">
                        {error}
                    </p>
                )}

                <button className="checkout-submit" type="submit" disabled={submitting}>
                    {submitting ? (
                        'جارٍ تأكيد الطلب…'
                    ) : (
                        <>
                            <span>تأكيد الطلب الآن — {cart.subtotal.toLocaleString('ar-EG')} ج.م</span>
                            <ArrowLeft size={18} aria-hidden="true" />
                        </>
                    )}
                </button>

                <div className="checkout-reassure">
                    <p>بالضغط على تأكيد، نضمن لك حق تجربة القطعة والقياس أمام المندوب مع سياسة استبدال لمدة 14 يوماً.</p>
                    <div className="checkout-reassure-row">
                        <span>
                            <CheckCircle2 size={14} aria-hidden="true" /> قياس ومعاينة أمام المندوب
                        </span>
                        <span>•</span>
                        <span>
                            <Lock size={14} aria-hidden="true" /> دفع عند الاستلام 0 مخاطرة
                        </span>
                        <span>•</span>
                        <span>
                            <ShieldCheck size={14} aria-hidden="true" /> قطن مصري أصيل
                        </span>
                    </div>
                </div>
            </aside>

            <div className="checkout-whatsapp" id="whatsapp-help">
                <div className="checkout-whatsapp-main">
                    <span className="checkout-whatsapp-icon">
                        <MessageSquare size={18} aria-hidden="true" />
                    </span>
                    <div>
                        <p className="checkout-whatsapp-title">تحتاج مساعدة في المقاسات أو العنوان؟</p>
                        <p className="checkout-whatsapp-text">فريقنا متواجد الآن عبر واتساب للرد الفوري ومساعدتك.</p>
                    </div>
                </div>
                <a className="checkout-whatsapp-link" href="https://wa.me/201000000000" target="_blank" rel="noreferrer">
                    تحدث معنا
                </a>
            </div>
        </>
    );
}
