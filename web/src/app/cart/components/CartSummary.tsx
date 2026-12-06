/**
 * Cart order-summary sidebar.
 * Shows subtotal, shipping, VAT note, total, the checkout CTA, payment options, and
 * a WhatsApp support card.
 */
import Link from 'next/link';
import { ArrowLeft, Lock, MessageSquare, Wallet } from 'lucide-react';
import type { Cart } from '@/types/cart';

/**
 * Renders the cart summary aside and support card.
 * @param cart - Cart totals and item count used to populate the summary.
 * @returns The order summary sidebar and WhatsApp helper card.
 */
export default function CartSummary({ cart }: { cart: Cart }) {
    return (
        <>
            <aside className="cart-summary">
                <div className="cart-summary-head">
                    <span className="cart-summary-kicker">فاتورة الشراء</span>
                    <h2>ملخص الطلب</h2>
                </div>

                <div className="cart-summary-rows">
                    <div className="cart-summary-row">
                        <span>إجمالي سعر القطع ({cart.totalItems.toLocaleString('ar-EG')})</span>
                        <strong>{cart.subtotal.toLocaleString('ar-EG')} ج.م</strong>
                    </div>
                    <div className="cart-summary-row">
                        <span>مصاريف الشحن</span>
                        <span className="cart-shipping-free">مجاناً بالكامل</span>
                    </div>
                    {/* <div className="cart-summary-row cart-vat-row">
            <span>ضريبة القيمة المضافة (14%)</span>
            <span>شاملة في الأسعار</span>
          </div> */}
                </div>

                <div className="cart-total-box">
                    <div className="cart-total-row">
                        <div>
                            <span className="cart-total-label">المبلغ الإجمالي</span>
                            {/* <span className="cart-total-note">شامل التوصيل والضرائب</span> */}
                        </div>
                        <div className="cart-total-amount">{cart.subtotal.toLocaleString('ar-EG')} ج.م</div>
                    </div>

                    <Link className="cart-checkout-btn" href="/checkout">
                        <span>إتمام الطلب وتحديد العنوان</span>
                        <ArrowLeft size={18} aria-hidden="true" />
                    </Link>

                    {/* <div className="cart-payment-note">
                        <div className="cart-payment-note-head">
                            <Wallet size={18} aria-hidden="true" />
                            <span>طرق الدفع المصرية الميسرة</span>
                        </div>
                        <p>الدفع نقداً عند الاستلام بعد المعاينة. باقي طرق الدفع ستتوفر قريباً.</p>
                        <div className="cart-payment-chips">
                            <span className="cart-payment-chip is-active">دفع عند الاستلام (COD)</span>
                            <span className="cart-payment-chip is-muted">إنستاباي InstaPay</span>
                            <span className="cart-payment-chip is-muted">ميزة Meeza</span>
                            <span className="cart-payment-chip is-muted">فيزا / ماستركارد</span>
                        </div>
                    </div> */}

                    {/* <p className="cart-summary-secure">
                        <Lock size={14} aria-hidden="true" />
                        دفع آمن ومشفّر • خدمة عملاء ومساعدة فورية
                    </p> */}
                </div>
            </aside>

            <div className="cart-whatsapp-card">
                <div className="cart-whatsapp-main">
                    <span className="cart-whatsapp-icon">
                        <MessageSquare size={20} aria-hidden="true" />
                    </span>
                    <div>
                        <p className="cart-whatsapp-title">محتار في اختيار مقاس الهودي؟</p>
                        <p className="cart-whatsapp-text">فريقنا متواجد على واتساب لمساعدتك خلال دقائق</p>
                    </div>
                </div>
                <a className="cart-whatsapp-link" href="https://wa.me/201000000000" target="_blank" rel="noreferrer">
                    تواصل الآن
                </a>
            </div>
        </>
    );
}
