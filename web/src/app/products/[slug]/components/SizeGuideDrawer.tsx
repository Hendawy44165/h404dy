/**
 * Size guide drawer component.
 * A modal overlay containing the interactive fit calculator, a dimension
 * comparison table, and measuring instructions. Rendered only when open.
 */

import { Ruler, X } from 'lucide-react'
import {
  calculateSizeRecommendation,
  GARMENT_DIMENSIONS,
  type FitPreference,
} from './fitCalculator'

/**
 * Props for {@link SizeGuideDrawer}.
 * Height/weight/fit values are controlled by the parent, which also handles close.
 */
interface SizeGuideDrawerProps {
  open: boolean
  height: number
  weight: number
  fit: FitPreference
  onHeightChange: (value: number) => void
  onWeightChange: (value: number) => void
  onFitChange: (value: FitPreference) => void
  onClose: () => void
}

/**
 * Renders the size guide dialog when `open` is true.
 * Computes a recommendation from the current measurements and highlights the
 * matching row in the dimensions table.
 *
 * @param props Open state, measurements, fit preference, and handlers.
 * @param props.open Whether the drawer is visible.
 * @param props.height Body height in centimeters.
 * @param props.weight Body weight in kilograms.
 * @param props.fit Preferred fit style.
 * @param props.onHeightChange Updates body height.
 * @param props.onWeightChange Updates body weight.
 * @param props.onFitChange Updates the fit preference.
 * @param props.onClose Closes the drawer.
 * @returns The dialog markup, or null when closed.
 */
export default function SizeGuideDrawer({
  open,
  height,
  weight,
  fit,
  onHeightChange,
  onWeightChange,
  onFitChange,
  onClose,
}: SizeGuideDrawerProps) {
  if (!open) return null

  const recommendation = calculateSizeRecommendation(height, weight, fit)

  return (
    <div
      className="pdp-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="دليل المقاسات الدقيق والمساعد الذكي"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="pdp-drawer-panel">
        <div className="pdp-block" style={{ gap: '1.5rem' }}>
          <div className="pdp-calc-head" style={{ paddingBottom: '1rem' }}>
            <div>
              <span className="home-section-eyebrow" style={{ fontSize: '10px' }}>
                نظام المقاسات المتطور
              </span>
              <h3 style={{ margin: '0.125rem 0 0', fontSize: '1.25rem', fontWeight: 700, color: 'var(--primary)' }}>
                دليل المقاسات الدقيق والمساعد الذكي
              </h3>
            </div>
            <button
              type="button"
              className="home-icon-btn"
              aria-label="إغلاق دليل المقاسات"
              onClick={onClose}
            >
              <X size={22} aria-hidden="true" />
            </button>
          </div>

          <div className="pdp-calc-card" style={{ background: 'var(--surface-container-low)' }}>
            <div className="pdp-block-head">
              <span style={{ fontWeight: 700, color: 'var(--primary)' }}>1. حاسبة المقاس والتوصية الفورية</span>
              <span className="pdp-edition-pill">قصّة بوكسي معتمدة</span>
            </div>

            <div className="pdp-calc-inputs">
              <div>
                <label htmlFor="drawer-height">الطول (سم)</label>
                <input
                  id="drawer-height"
                  type="number"
                  min={150}
                  max={210}
                  value={height}
                  onChange={(event) => onHeightChange(Number(event.target.value))}
                />
              </div>
              <div>
                <label htmlFor="drawer-weight">الوزن (كجم)</label>
                <input
                  id="drawer-weight"
                  type="number"
                  min={50}
                  max={130}
                  value={weight}
                  onChange={(event) => onWeightChange(Number(event.target.value))}
                />
              </div>
              <div>
                <label htmlFor="drawer-fit">ستايل اللبس</label>
                <select
                  id="drawer-fit"
                  value={fit}
                  onChange={(event) => onFitChange(event.target.value as FitPreference)}
                >
                  <option value="boxy">واسعة مريحة Boxy</option>
                  <option value="regular">عادية ملائمة Regular</option>
                  <option value="oversized">أوفرسايز واسع جداً</option>
                </select>
              </div>
            </div>

            <div className="pdp-calc-result">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)' }}>
                    المقاس الأمثل لك:
                  </span>
                  <span className="pdp-calc-badge">مقاس {recommendation.size}</span>
                  <span className="pdp-badge-light">الصدر: {recommendation.chestRange}</span>
                </div>
                <p className="pdp-calc-reason">{recommendation.reasoning}</p>
              </div>
            </div>
          </div>

          <div className="pdp-block" style={{ gap: '0.5rem' }}>
            <div className="pdp-block-head">
              <span style={{ fontWeight: 700, color: 'var(--primary)' }}>2. جدول مقارنة قياسات القطعة والجسم (سم)</span>
              <span style={{ fontSize: '10px', color: 'var(--outline)' }}>القياس بالهودي مفروداً</span>
            </div>
            <div className="pdp-table-wrap" style={{ border: '1px solid var(--outline-variant)', borderRadius: '0.25rem' }}>
              <table className="pdp-dim-table">
                <thead>
                  <tr>
                    <th>المقاس</th>
                    <th>عرض الصدر مسطح</th>
                    <th>محيط الصدر المناسب</th>
                    <th>نزول الكتف</th>
                    <th>طول الهودي</th>
                    <th>طول الكم</th>
                  </tr>
                </thead>
                <tbody>
                  {GARMENT_DIMENSIONS.map((row) => (
                    <tr
                      key={row.size}
                      className={
                        row.disabled
                          ? 'is-out'
                          : row.size === recommendation.size
                            ? 'is-highlighted'
                            : undefined
                      }
                    >
                      <td><strong>{row.size}{row.disabled ? ' (نفد)' : row.size === recommendation.size ? ' (المقترح)' : ''}</strong></td>
                      <td>{row.flatChest}</td>
                      <td>{row.chest}</td>
                      <td>{row.shoulder}</td>
                      <td>{row.length}</td>
                      <td>{row.sleeve}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pdp-calc-card" style={{ gap: '0.5rem' }}>
            <p style={{ margin: 0, fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
              <Ruler size={16} style={{ color: 'var(--secondary)' }} aria-hidden="true" />
              <span>كيف تقيس هودي مفضل لديك على سطح مستوٍ:</span>
            </p>
            <div className="pdp-fabric-matrix" style={{ background: 'transparent', border: 0, padding: 0 }}>
              <div><strong>• عرض الصدر مسطح:</strong> قس المسافة بالعرض من تحت الإبط إلى الإبط الآخر.</div>
              <div><strong>• الطول الكامل:</strong> قس من أعلى نقطة في الكتف نزولاً إلى نهاية الإسورة السفلية.</div>
              <div><strong>• نزول الكتف:</strong> المسافة المستقيمة بين خطي خياطة الكتف المنسدل.</div>
              <div><strong>• طول الكم:</strong> من خط خياطة الكتف الساقط حتى نهاية طرف الكم.</div>
            </div>
          </div>
        </div>

        <div className="pdp-bag-row" style={{ paddingTop: '1.5rem', borderTop: '1px solid var(--outline-variant)' }}>
          <button type="button" className="pdp-add-btn" onClick={onClose}>
            تثبيت المقاس والمتابعة
          </button>
          <button
            type="button"
            className="pdp-instapay-btn"
            style={{ width: 'auto', paddingInline: '1.25rem' }}
            onClick={onClose}
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  )
}
