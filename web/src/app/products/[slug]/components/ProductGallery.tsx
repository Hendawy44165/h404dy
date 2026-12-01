import { Camera } from 'lucide-react'
import { PDP_VARIANTS } from './fitCalculator'

interface ProductGalleryProps {
  productName: string
  colorIndex: number
  onSelectColor: (index: number) => void
}

export default function ProductGallery({
  productName,
  colorIndex,
  onSelectColor,
}: ProductGalleryProps) {
  const activeVariant = PDP_VARIANTS[colorIndex] ?? PDP_VARIANTS[0]

  return (
    <div className="pdp-gallery-col">
      <div className="pdp-stage">
        <img
          src={activeVariant.image}
          alt={`${productName} - ${activeVariant.name}`}
        />
        <div className="pdp-stage-badges">
          <span className="pdp-badge-dark">قطن مصري ممشوط 100%</span>
          <span className="pdp-badge-light">وزن فائق 450 جرام GSM</span>
        </div>
        <div className="pdp-stage-caption">
          <Camera size={16} aria-hidden="true" />
          <span>تصوير واقعي مسطح للقطعة الحقيقية</span>
        </div>
      </div>

      <div className="pdp-thumb-deck">
        {PDP_VARIANTS.map((variant, index) => (
          <button
            key={variant.key}
            type="button"
            className={`pdp-thumb-btn${index === colorIndex ? ' is-active' : ''}`}
            aria-label={`معاينة لون ${variant.name}`}
            aria-pressed={index === colorIndex}
            onClick={() => onSelectColor(index)}
          >
            <img src={variant.image} alt={variant.name} loading="lazy" />
            <span className="pdp-thumb-label">{variant.short}</span>
          </button>
        ))}
      </div>

      <div className="pdp-confidence-grid">
        <div>
          <p className="pdp-confidence-kicker">كثافة النسيج</p>
          <p className="pdp-confidence-val">450 GSM</p>
          <p className="pdp-confidence-sub">فرنش تيري ثقيل متماسك</p>
        </div>
        <div className="pdp-confidence-mid">
          <p className="pdp-confidence-kicker">نوع الألياف</p>
          <p className="pdp-confidence-val">100% قطن مصري</p>
          <p className="pdp-confidence-sub">طويل التيلة ممشوط ناعم</p>
        </div>
        <div>
          <p className="pdp-confidence-kicker">القصّة والتصميم</p>
          <p className="pdp-confidence-val">بوكسي مريح (Boxy)</p>
          <p className="pdp-confidence-sub">كابيشون مزدوج بدون حبال</p>
        </div>
      </div>
    </div>
  )
}
