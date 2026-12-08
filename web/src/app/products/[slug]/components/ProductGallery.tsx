/**
 * Product gallery component.
 * Shows the active colorway image with feature badges, thumbnails for all
 * variants, and a fabric/cut confidence grid. Selection is controlled by the parent.
 */

import { resolveColorImage } from '@/lib/hoodieColors';
import type { ProductColor } from '@/types/catalog';
import { PDP_VARIANTS } from './fitCalculator';

/**
 * Props for {@link ProductGallery}.
 * `colorIndex` selects the active variant; `onSelectColor` reports thumbnail clicks.
 */
interface ProductGalleryProps {
    productName: string;
    productImage?: string;
    colors?: ProductColor[];
    colorIndex: number;
    onSelectColor: (index: number) => void;
}

/**
 * Renders the product image stage and color thumbnails.
 *
 * @param props Product name, optional colors, active color index, and color selection handler.
 * @returns The gallery column markup.
 */
export default function ProductGallery({ productName, productImage = '/assets/black-hoodie.jpeg', colors, colorIndex, onSelectColor }: ProductGalleryProps) {
    const variants = colors && colors.length > 0
        ? colors.map((color) => ({
            key: color.name,
            name: color.nameAr,
            short: color.nameAr,
            image: resolveColorImage(color, productImage),
        }))
        : PDP_VARIANTS;
    const activeVariant = variants[colorIndex] ?? variants[0];

    return (
        <div className="pdp-gallery-col">
            <div className="pdp-stage">
                <img src={activeVariant.image} alt={`${productName} - ${activeVariant.name}`} />
                <div className="pdp-stage-badges">
                    <span className="pdp-badge-dark">قطن مصري 100%</span>
                    <span className="pdp-badge-light">صُنع في مصر • مريح للشتاء</span>
                </div>
            </div>

            <div className="pdp-thumb-deck">
                {variants.map((variant, index) => (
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
                    <p className="pdp-confidence-kicker">الخامة</p>
                    <p className="pdp-confidence-val">قطن مصري 100%</p>
                </div>
                <div className="pdp-confidence-mid">
                    <p className="pdp-confidence-kicker">الصناعة</p>
                    <p className="pdp-confidence-val">صُنع في مصر</p>
                </div>
                <div>
                    <p className="pdp-confidence-kicker">الموسم</p>
                    <p className="pdp-confidence-val">مريح للشتاء</p>
                </div>
            </div>
        </div>
    );
}
