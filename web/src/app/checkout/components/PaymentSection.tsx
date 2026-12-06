/**
 * Checkout payment-method section.
 * Shows cash-on-delivery as the sole active method and lists other methods as
 * disabled/"coming soon" options.
 */
import { Lock, ShieldCheck, Wallet } from 'lucide-react'

/** Payment methods rendered as disabled options until they become available. */
const unavailableMethods = [
  {
    title: 'إنستاباي InstaPay',
    description: 'تحويل فوري عبر شبكة المدفوعات اللحظية.',
    badge: 'InstaPay',
  },
  {
    title: 'البطاقات البنكية وكارت ميزة',
    description: 'Visa / Mastercard / Meeza مع حماية OTP.',
    badge: 'Visa / Meeza',
  },
  {
    title: 'تقسيط ڤاليو (valU)',
    description: 'خطط تقسيط ميسرة من 3 حتى 24 شهراً.',
    badge: 'valU',
  },
]

/**
 * Renders the payment method selection section.
 * @returns The payment section with COD selected and other methods disabled.
 */
export default function PaymentSection() {
  return (
    <section className="checkout-section">
      <div className="checkout-section-head">
        <div className="checkout-section-title">
          <span className="checkout-section-number">04</span>
          <h2>طرق الدفع الآمنة والمؤكدة</h2>
        </div>
        <span className="checkout-secure">
          <Lock size={16} aria-hidden="true" />
          معاملات مشفرة 100%
        </span>
      </div>

      <div className="checkout-payment-list">
        <div className="checkout-payment-card is-selected">
          <label className="checkout-payment-label">
            <div className="checkout-payment-main">
              <input type="radio" name="payment_choice" value="cod" checked readOnly />
              <div>
                <div className="checkout-payment-title-row">
                  <span>الدفع عند الاستلام (COD)</span>
                  <span className="checkout-payment-badge is-accent">المعاينة أولاً</span>
                </div>
                <p>ادفع نقداً للمندوب فقط بعد فحص واستلام شحنتك بالكامل.</p>
              </div>
            </div>
            <Wallet size={22} aria-hidden="true" />
          </label>
          <div className="checkout-payment-detail">
            <ShieldCheck size={20} aria-hidden="true" />
            <p>
              <strong>ميزة قياس وتجربة القطعة أمام المندوب:</strong>
              {' '}لك الحق الكامل في فتح الشحنة، فحص خامات الهودي، وقياس المقاس المناسب قبل دفع أي مبلغ.
            </p>
          </div>
        </div>

        {unavailableMethods.map((method) => (
          <div className="checkout-payment-card is-disabled" key={method.title}>
            <label className="checkout-payment-label">
              <div className="checkout-payment-main">
                <input type="radio" name="payment_choice" value={method.badge} disabled />
                <div>
                  <div className="checkout-payment-title-row">
                    <span>{method.title}</span>
                    <span className="checkout-payment-badge is-unavailable">غير متاح حالياً</span>
                  </div>
                  <p>{method.description}</p>
                </div>
              </div>
              <span className="checkout-payment-method-badge">{method.badge}</span>
            </label>
          </div>
        ))}
      </div>
    </section>
  )
}
