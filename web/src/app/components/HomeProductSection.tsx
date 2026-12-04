'use client'

/**
 * Home product catalog section with design-based filter tabs.
 * Owns the active filter state and renders skeleton, error, or a grid of static
 * hoodie cards (each with client-side color selection) depending on the load state
 * supplied by the parent page.
 */
import { useState } from 'react'
import Link from 'next/link'
import { Plus } from 'lucide-react'

/** Filter tab keys used to narrow the hoodie catalog by design category. */
type FilterKey = 'all' | 'heavy' | 'geometric' | 'calligraphy'

/** A selectable hoodie color with its display name, swatch hex, and image path. */
interface ColorOption {
  name: string
  hex: string
  image: string
}

/** Static catalog entry for a hoodie card. */
interface HoodieItem {
  id: string
  slug: string
  title: string
  category: Exclude<FilterKey, 'all'>
  description: string
  price: string
  rightBadge: string
  rightBadgeBg?: string
  leftBadge: string
  leftBadgeBg?: string
  defaultColorIndex: number
}

/** Available color options used by every hoodie card's swatch selector. */
const COLOR_OPTIONS: ColorOption[] = [
  { name: 'أسود فحمي', hex: '#1b1c1b', image: '/assets/H404dy.jpg' },
  { name: 'بيج صحراوي', hex: '#d6c7b2', image: '/assets/sand.jpg' },
  { name: 'زيتي غابات', hex: '#3e4834', image: '/assets/oily.jpg' },
  { name: 'كحلي حجري', hex: '#465463', image: '/assets/blue.jpg' },
]

/** Filter tab definitions mapping each key to its Arabic label. */
const FILTER_TABS: Array<{ key: FilterKey; label: string }> = [
  { key: 'all', label: 'الكل' },
  { key: 'heavy', label: 'هوديز 450GSM قطن ثقيل' },
  { key: 'geometric', label: 'هوديز مطرزة هندسياً' },
  { key: 'calligraphy', label: 'هوديز كاليجرافي وتيبوغرافي' },
]

/** Static hoodie catalog entries rendered by the product grid. */
const HOODIE_ITEMS: HoodieItem[] = [
  {
    id: '1',
    slug: 'h404dy-iconic-hoodie',
    title: 'هودي H4O4DY الأيقوني',
    category: 'heavy',
    description: 'قطن مصري ممشط 450 جرام • قصة Boxy Fit واسعة',
    price: '1,750 ج.م',
    rightBadge: '450 GSM',
    leftBadge: 'الأكثر مبيعاً',
    leftBadgeBg: '#994624',
    defaultColorIndex: 0,
  },
  {
    id: '2',
    slug: 'geometric-cube-hoodie',
    title: 'هودي المكعب الهندسي',
    category: 'geometric',
    description: 'تطريز معماري دقيق بالصدر • كابيشون مزدوج البطانة',
    price: '1,650 ج.م',
    rightBadge: '450 GSM',
    leftBadge: 'تطريز نغمي',
    leftBadgeBg: '#494642',
    defaultColorIndex: 1,
  },
  {
    id: '3',
    slug: 'isometric-grid-hoodie',
    title: 'هودي الشبكة الإيزومترية',
    category: 'geometric',
    description: 'طباعة سلك سكرين مائية مدمجة • أكمام منسوجة بمتانة',
    price: '1,700 ج.م',
    rightBadge: '450 GSM',
    leftBadge: 'إصدار محدود',
    leftBadgeBg: '#14532d',
    defaultColorIndex: 2,
  },
  {
    id: '4',
    slug: 'density-calligraphy-hoodie',
    title: 'هودي كاليجرافي الكثافة',
    category: 'calligraphy',
    description: 'عبارات كاليجرافي هندسي نغمي • نسيج ترافرتين ناعم',
    price: '1,750 ج.م',
    rightBadge: '450 GSM',
    leftBadge: 'خط عربي هندسي',
    leftBadgeBg: '#7a2f0f',
    defaultColorIndex: 3,
  },
  {
    id: '5',
    slug: 'oversized-carbon-hoodie',
    title: 'هودي الأوفسايز الكربوني الممشط',
    category: 'heavy',
    description: 'حلقات فرنش تيري داخلية دافئة • جيب كنغر خفي',
    price: '1,800 ج.م',
    rightBadge: '450 GSM',
    leftBadge: 'إصدار متجدد',
    leftBadgeBg: '#111111',
    defaultColorIndex: 0,
  },
  {
    id: '6',
    slug: 'quiet-desert-cube-hoodie',
    title: 'هودي المكعب الصحراوي الهادئ',
    category: 'geometric',
    description: 'درجة البيج الترابية مع درزات مزدوجة معززة',
    price: '1,650 ج.م',
    rightBadge: 'تطريز نغمي',
    rightBadgeBg: '#494642',
    leftBadge: 'إصدار متجدد',
    leftBadgeBg: '#111111',
    defaultColorIndex: 1,
  },
  {
    id: '7',
    slug: 'green-architecture-hoodie',
    title: 'هودي المعمارية الخضراء',
    category: 'geometric',
    description: 'مطبوع بأحبار مائية نباتية خالية من البلاستيك',
    price: '1,720 ج.م',
    rightBadge: '450 GSM',
    rightBadgeBg: '#14532d',
    leftBadge: 'إصدار متجدد',
    leftBadgeBg: '#111111',
    defaultColorIndex: 2,
  },
  {
    id: '8',
    slug: 'dark-navy-typography-hoodie',
    title: 'هودي التيبوغرافي الكحلي المعتم',
    category: 'calligraphy',
    description: 'نسيج قطني طويل التيلة فائق النعومة والمتانة',
    price: '1,780 ج.م',
    rightBadge: 'خط عربي',
    rightBadgeBg: '#7a2f0f',
    leftBadge: 'إصدار متجدد',
    leftBadgeBg: '#111111',
    defaultColorIndex: 3,
  },
]

/** Props for the home product section, driven by the parent's catalog load state. */
interface HomeProductSectionProps {
  loadState: 'loading' | 'ready' | 'failed'
  errorMessage: string
  onRetry: () => void
}

/**
 * Renders the filterable home product catalog.
 * @param loadState - Current catalog load status controlling which UI state is shown.
 * @param errorMessage - Localized message displayed when loading failed.
 * @param onRetry - Callback invoked by the retry button to re-attempt loading.
 * @returns The product section with filter tabs and state-aware content.
 */
export default function HomeProductSection({
  loadState,
  errorMessage,
  onRetry,
}: HomeProductSectionProps) {
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all')

  const visibleItems = activeFilter === 'all'
    ? HOODIE_ITEMS
    : HOODIE_ITEMS.filter((item) => item.category === activeFilter)

  return (
    <section className="home-section" id="categories">
      <div className="home-section-header home-catalog-header">
        <div>
          <span className="home-section-eyebrow">كتالوج الهوديز الحصري</span>
          <h2>تشكيلات حسب التصميم والخامة</h2>
        </div>

        <div className="home-category-bar" aria-label="تصنيف المنتجات">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={activeFilter === tab.key ? 'is-selected' : ''}
              aria-pressed={activeFilter === tab.key}
              onClick={() => setActiveFilter(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loadState === 'loading' && <ProductSkeleton count={8} />}
      {loadState === 'failed' && <LoadError message={errorMessage} onRetry={onRetry} />}
      {loadState === 'ready' && (
        <>
          <div className="home-product-grid">
            {visibleItems.map((item) => <HoodieCard key={item.id} item={item} />)}
          </div>
          <p className="home-catalog-end">وصلت إلى نهاية التشكيلة المتاحة حالياً.</p>
        </>
      )}
    </section>
  )
}

/**
 * Renders placeholder skeleton cards while the catalog loads.
 * @param count - Number of skeleton cards to render.
 * @returns A status-announced grid of skeleton placeholders.
 */
function ProductSkeleton({ count }: { count: number }) {
  return (
    <div className="home-product-grid home-skeleton-grid" aria-label="جارٍ تحميل المنتجات" role="status">
      {Array.from({ length: count }, (_, index) => <div className="home-skeleton-card" key={index} />)}
    </div>
  )
}

/**
 * Renders the catalog load-error message with a retry action.
 * @param message - Localized error text to display.
 * @param onRetry - Callback invoked when the user requests a retry.
 * @returns The alert container with a retry button.
 */
function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="home-load-error" role="alert">
      <p>{message}</p>
      <button type="button" onClick={onRetry}>إعادة المحاولة</button>
    </div>
  )
}

/**
 * Renders a single hoodie card with badge overlays and a local color selector.
 * @param item - Static hoodie catalog data used to populate the card.
 * @returns The product card with image, swatches, description, price, and add link.
 */
function HoodieCard({ item }: { item: HoodieItem }) {
  const [selectedColorIndex, setSelectedColorIndex] = useState(item.defaultColorIndex)
  const activeColor = COLOR_OPTIONS[selectedColorIndex] ?? COLOR_OPTIONS[0]

  return (
    <article className="home-product-card">
      <div>
        <Link
          className="home-product-image"
          href="/products"
          aria-label={`عرض ${item.title}`}
        >
          <img src={activeColor.image} alt={`${item.title} ${activeColor.name}`} loading="lazy" />
          <span
            className="home-card-badge-right"
            style={item.rightBadgeBg ? { backgroundColor: item.rightBadgeBg } : undefined}
          >
            {item.rightBadge}
          </span>
          <span
            className="home-card-badge-left"
            style={item.leftBadgeBg ? { backgroundColor: item.leftBadgeBg } : undefined}
          >
            {item.leftBadge}
          </span>
        </Link>

        <div className="home-swatch-row">
          <span className="home-color-label">
            اللون: <b>{activeColor.name}</b>
          </span>
          <div className="home-swatches" aria-label="الألوان المتاحة">
            {COLOR_OPTIONS.map((color, index) => (
              <button
                key={color.name}
                type="button"
                title={color.name}
                aria-label={`${item.title} - ${color.name}`}
                aria-pressed={index === selectedColorIndex}
                className={`home-swatch-btn${index === selectedColorIndex ? ' is-active' : ''}`}
                style={{ backgroundColor: color.hex }}
                onClick={() => setSelectedColorIndex(index)}
              />
            ))}
          </div>
        </div>

        <Link className="home-product-name" href="/products">
          {item.title}
        </Link>
        <p className="home-product-description">{item.description}</p>
      </div>

      <div className="home-product-footer">
        <span className="home-price">{item.price}</span>
        <Link className="home-add-button" href="/products">
          <span>إضافة للسلة</span>
          <Plus size={15} aria-hidden="true" />
        </Link>
      </div>
    </article>
  )
}
