/**
 * Product gallery component.
 * Shows the active colorway image with feature badges, thumbnails for all
 * variants, and a fabric/cut confidence grid. Selection is controlled by the parent.
 */

import { PDP_VARIANTS } from './fitCalculator';

/**
 * Props for {@link ProductGallery}.
 * `colorIndex` selects the active variant; `onSelectColor` reports thumbnail clicks.
 */
interface ProductGalleryProps {
    productName: string;
    colorIndex: number;
    onSelectColor: (index: number) => void;
}

/**
 * Renders the product image stage and color thumbnails.
 *
 * @param props Product name, active color index, and color selection handler.
 * @param props.productName Localized product name used in image alt text.
 * @param props.colorIndex Index of the active color variant.
 * @param props.onSelectColor Selects a color variant by index.
 * @returns The gallery column markup.
 */
export default function ProductGallery({ productName, colorIndex, onSelectColor }: ProductGalleryProps) {
    const activeVariant = PDP_VARIANTS[colorIndex] ?? PDP_VARIANTS[0];

    return (
        <div className="pdp-gallery-col">
            <div className="pdp-stage">
                <img src={activeVariant.image} alt={`${productName} - ${activeVariant.name}`} />
                <div className="pdp-stage-badges">
                    <span className="pdp-badge-dark">قطن مصري ممشوط 100%</span>
                    <span className="pdp-badge-light">وزن فائق 450 جرام GSM</span>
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
                </div>
                <div className="pdp-confidence-mid">
                    <p className="pdp-confidence-kicker">نوع الألياف</p>
                    <p className="pdp-confidence-val">100% قطن مصري</p>
                </div>
                <div>
                    <p className="pdp-confidence-kicker">القصّة والتصميم</p>
                    <p className="pdp-confidence-val">بوكسي مريح (Boxy)</p>
                </div>
            </div>
        </div>
    );
}
