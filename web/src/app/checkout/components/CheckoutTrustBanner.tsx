/**
 * Static trust banner shown at the top of the checkout form.
 * Reassures users about inspection/testing at the door and free returns.
 */
import { ShieldCheck } from 'lucide-react'

/**
 * Renders the checkout trust banner.
 * @returns The inspection-guarantee banner UI.
 */
export default function CheckoutTrustBanner() {
  return (
    <div className="checkout-trust">
      <ShieldCheck className="checkout-trust-icon" size={28} aria-hidden="true" />
      <div>
        <p className="checkout-trust-title">ضمان المعاينة والتجربة أمام المندوب في منزلك</p>
        <p className="checkout-trust-text">
          يمكنك فحص الخامات وقياس الهودي بالكامل قبل تسليم أي مبلغ للمندوب، مع إمكانية الإرجاع
          أو الاستبدال الفوري بدون تعقيد.
        </p>
      </div>
    </div>
  )
}
