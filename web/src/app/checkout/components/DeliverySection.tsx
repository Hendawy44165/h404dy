/**
 * Checkout delivery-details form sections.
 * Collects recipient name, phone, address, and notes, with a fixed country and
 * shipping method. Fully controlled through the parent's `form` state and `onChange`.
 */
import { Lock, MessageCircle } from 'lucide-react'

/** Controlled shape of the checkout delivery form. */
export interface CheckoutFormState {
  fullName: string
  phone: string
  governorate: string
  area: string
  street: string
  apartment: string
  landmark: string
  notes: string
}

/** Egyptian governorates offered in the delivery dropdown. */
const governorates = [
  'القاهرة',
  'الجيزة',
  'الإسكندرية',
  'القليوبية',
  'الدقهلية',
  'الغربية',
  'الشرقية',
  'البحر الأحمر',
  'جنوب سيناء',
  'باقي محافظات الجمهورية',
]

/** Props for the delivery form sections. */
interface DeliverySectionProps {
  form: CheckoutFormState
  onChange: (changes: Partial<CheckoutFormState>) => void
}

/**
 * Renders the contact, address, and shipping form sections.
 * @param form - Current form values for all controlled fields.
 * @param onChange - Callback receiving partial updates to merge into the form state.
 * @returns The three delivery-related form sections.
 */
export default function DeliverySection({ form, onChange }: DeliverySectionProps) {
  return (
    <>
      <section className="checkout-section">
        <div className="checkout-section-head">
          <div className="checkout-section-title">
            <span className="checkout-section-number">01</span>
            <h2>بيانات التواصل والمستلم</h2>
          </div>
        </div>

        <div className="checkout-fields">
          <div className="checkout-field is-full">
            <label htmlFor="checkout-full-name">الاسم ثلاثي أو بالكامل <span className="checkout-required">*</span></label>
            <input
              id="checkout-full-name"
              required
              minLength={2}
              value={form.fullName}
              onChange={(event) => onChange({ fullName: event.target.value })}
              autoComplete="name"
              placeholder="مثال: كريم السيد أحمد"
            />
          </div>

          <div className="checkout-field is-full">
            <label htmlFor="checkout-phone">رقم الموبايل المصري للتأكيد <span className="checkout-required">*</span></label>
            <div className="checkout-phone">
              <span className="checkout-phone-prefix">+20</span>
              <input
                id="checkout-phone"
                required
                minLength={7}
                inputMode="tel"
                value={form.phone}
                onChange={(event) => onChange({ phone: event.target.value })}
                autoComplete="tel-national"
                placeholder="10XXXXXXXX"
              />
            </div>
            <p className="checkout-hint">
              <MessageCircle size={15} aria-hidden="true" />
              سيتم إرسال رسالة واتساب فورية لتأكيد الموعد مع المندوب
            </p>
          </div>
        </div>
      </section>

      <section className="checkout-section">
        <div className="checkout-section-head">
          <div className="checkout-section-title">
            <span className="checkout-section-number">02</span>
            <h2>عنوان التوصيل في جمهورية مصر العربية</h2>
          </div>
          <span className="checkout-section-badge">توصيل منزلي مباشر</span>
        </div>

        <div className="checkout-fields">
          <div className="checkout-field">
            <label>الدولة</label>
            <div className="checkout-locked">
              <span>جمهورية مصر العربية</span>
              <Lock size={16} aria-hidden="true" />
            </div>
          </div>

          <div className="checkout-field">
            <label htmlFor="checkout-governorate">المحافظة <span className="checkout-required">*</span></label>
            <select
              id="checkout-governorate"
              required
              value={form.governorate}
              onChange={(event) => onChange({ governorate: event.target.value })}
            >
              <option value="">اختر المحافظة</option>
              {governorates.map((governorate) => (
                <option key={governorate} value={governorate}>{governorate}</option>
              ))}
            </select>
          </div>

          <div className="checkout-field is-full">
            <label htmlFor="checkout-area">الحي / المنطقة أو المدينة <span className="checkout-required">*</span></label>
            <input
              id="checkout-area"
              required
              minLength={2}
              value={form.area}
              onChange={(event) => onChange({ area: event.target.value })}
              placeholder="مثال: التجمع الخامس، المعادي، الشيخ زايد..."
            />
          </div>

          <div className="checkout-field is-full">
            <label htmlFor="checkout-street">اسم الشارع ورقم المبنى <span className="checkout-required">*</span></label>
            <input
              id="checkout-street"
              required
              minLength={3}
              value={form.street}
              onChange={(event) => onChange({ street: event.target.value })}
              autoComplete="street-address"
              placeholder="اسم الشارع، رقم العمارة أو الفيلا"
            />
          </div>

          <div className="checkout-field">
            <label htmlFor="checkout-apartment">رقم الشقة والدور</label>
            <input
              id="checkout-apartment"
              value={form.apartment}
              onChange={(event) => onChange({ apartment: event.target.value })}
              placeholder="الدور الثالث - شقة 12"
            />
          </div>

          <div className="checkout-field">
            <label htmlFor="checkout-landmark">علامة مميزة قريبة</label>
            <input
              id="checkout-landmark"
              value={form.landmark}
              onChange={(event) => onChange({ landmark: event.target.value })}
              placeholder="بجوار ووترواي / أمام مجمع البنوك"
            />
          </div>

          <div className="checkout-field is-full">
            <label htmlFor="checkout-notes">ملاحظات خاصة بالمندوب والتوصيل</label>
            <input
              id="checkout-notes"
              value={form.notes}
              onChange={(event) => onChange({ notes: event.target.value })}
              placeholder="برجاء الاتصال قبل الوصول بنصف ساعة للمعاينة والتجربة"
            />
          </div>
        </div>
      </section>

      <section className="checkout-section">
        <div className="checkout-section-head">
          <div className="checkout-section-title">
            <span className="checkout-section-number">03</span>
            <h2>طريقة الشحن والتوصيل</h2>
          </div>
        </div>

        <label className="checkout-option is-selected">
          <input type="radio" name="shipping_method" checked readOnly />
          <div className="checkout-option-body">
            <div className="checkout-option-title-row">
              <span>شحن قياسي مؤكد (خلال 24-48 ساعة)</span>
              <span className="checkout-option-badge">الأكثر اختياراً</span>
            </div>
            <p>توصيل آمن لباب البيت مع إمكانية القياس والتأكيد المباشر.</p>
          </div>
          <div className="checkout-option-price">
            <strong>مجاناً</strong>
            <span>لكافة محافظات مصر</span>
          </div>
        </label>
      </section>
    </>
  )
}
