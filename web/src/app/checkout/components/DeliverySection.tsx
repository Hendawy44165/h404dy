import type { DeliveryDetails } from '@/types/order'

const governorates = ['القاهرة', 'الجيزة', 'الإسكندرية', 'الدقهلية', 'الشرقية', 'القليوبية', 'البحر الأحمر', 'أسوان']

interface DeliverySectionProps {
  delivery: DeliveryDetails
  onChange: (changes: Partial<DeliveryDetails>) => void
}

export default function DeliverySection({ delivery, onChange }: DeliverySectionProps) {
  return (
    <section>
      <h2>بيانات التواصل والتوصيل</h2>
      <div className="checkout-fields">
        <label>
          <span>الاسم بالكامل</span>
          <input required minLength={2} value={delivery.fullName} onChange={(event) => onChange({ fullName: event.target.value })} autoComplete="name" />
        </label>
        <label>
          <span>رقم الهاتف</span>
          <input required minLength={7} inputMode="tel" value={delivery.phone} onChange={(event) => onChange({ phone: event.target.value })} autoComplete="tel" />
        </label>
        <label>
          <span>المحافظة</span>
          <select required value={delivery.governorate} onChange={(event) => onChange({ governorate: event.target.value })}>
            <option value="">اختر المحافظة</option>
            {governorates.map((governorate) => <option key={governorate} value={governorate}>{governorate}</option>)}
          </select>
        </label>
        <label className="full-field">
          <span>عنوان التوصيل</span>
          <textarea required minLength={5} rows={3} value={delivery.address} onChange={(event) => onChange({ address: event.target.value })} autoComplete="street-address" />
        </label>
        <label className="full-field">
          <span>ملاحظات (اختياري)</span>
          <textarea rows={2} value={delivery.notes} onChange={(event) => onChange({ notes: event.target.value })} />
        </label>
      </div>
    </section>
  )
}
