/**
 * Catalog filter form component.
 * Provides search, size/color checkboxes, material, availability, price range,
 * and sort controls. Filter values are owned by the parent via a draft state.
 */

import { useState, type SubmitEvent } from 'react';
import type { ProductQueryState } from '@/lib/productQuery';

/**
 * Props for {@link ProductFilters}.
 * All filter values are controlled; the parent owns draft state and handlers.
 */
interface ProductFiltersProps {
    activeFilters: ProductQueryState;
    draft: ProductQueryState;
    onDraftChange: (draft: ProductQueryState) => void;
    onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
    onClear: () => void;
    onToggle: (key: 'size' | 'colorName', value: string) => void;
    onPriceChange: (key: 'minPrice' | 'maxPrice', value: string) => void;
}

const sizes = ['S', 'M', 'L', 'XL'];
const colors = [
    ['Washed Charcoal', 'أسود فحمي'],
    ['Desert Sand', 'بيج صحراوي'],
    ['Olive', 'زيتي غابات'],
    ['Stone Navy', 'كحلي حجري'],
] as const;

/**
 * Renders the catalog filter panel.
 * Emits draft changes on input, toggles on checkbox clicks, price updates on
 * numeric input, and submits/clears through the provided callbacks.
 *
 * @param props Filter state and change/submit handlers.
 * @param props.draft Current editable filter values.
 * @param props.onDraftChange Replaces the draft when a text/select field changes.
 * @param props.onSubmit Handles form submission.
 * @param props.onClear Clears all filters.
 * @param props.onToggle Toggles a size or color checkbox value.
 * @param props.onPriceChange Updates a price bound.
 * @returns A form element containing all filter fields.
 */
export default function ProductFilters({ activeFilters, draft, onDraftChange, onSubmit, onClear, onToggle, onPriceChange }: ProductFiltersProps) {
    const [isOpen, setIsOpen] = useState(false);
    const appliedFilters = getAppliedFilterLabels(activeFilters);

    function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        onSubmit(event);
        setIsOpen(false);
    }

    return (
        <section className="product-filter-panel" aria-label="تصفية المنتجات">
            <button
                type="button"
                className="filter-toggle"
                aria-expanded={isOpen}
                aria-controls="product-filter-form"
                onClick={() => setIsOpen((open) => !open)}
            >
                <span>تصفية المنتجات</span>
                <span>{isOpen ? 'إغلاق الفلاتر' : 'فتح الفلاتر'}</span>
            </button>
            {!isOpen && appliedFilters.length > 0 && (
                <div className="applied-filters" aria-label="الفلاتر المطبقة">
                    {appliedFilters.map((filter) => (
                        <span className="applied-filter" key={filter}>
                            {filter}
                        </span>
                    ))}
                </div>
            )}
            {isOpen && (
                <form id="product-filter-form" className="discovery-filters" onSubmit={handleSubmit} aria-label="تصفية المنتجات">
                    <div className="filter-card-head">
                        <div>
                            {/* <span className="filter-card-kicker">اكتشف المجموعة</span> */}
                            <h2>تصفية المنتجات</h2>
                        </div>
                        <button type="button" className="filter-clear" onClick={onClear}>
                            مسح الفلاتر
                        </button>
                    </div>

                    <div className="filter-fields">
                        {/* <div className="filter-field filter-search">
                    <label htmlFor="collection-search">بحث</label>
                    <input id="collection-search" type="search" value={draft.q} onChange={(event) => onDraftChange({ ...draft, q: event.target.value })} placeholder="الاسم أو الوصف أو الخامة" />
                </div> */}
                        <fieldset className="filter-field filter-sizes">
                            <legend>المقاس</legend>
                            <div className="filter-options">
                                {sizes.map((size) => (
                                    <label key={size}>
                                        <input type="checkbox" checked={draft.size.includes(size)} onChange={() => onToggle('size', size)} />
                                        <span>{size}</span>
                                    </label>
                                ))}
                            </div>
                        </fieldset>
                        <fieldset className="filter-field filter-colors">
                            <legend>اللون</legend>
                            <div className="filter-options">
                                {colors.map(([name, label]) => (
                                    <label key={name}>
                                        <input type="checkbox" checked={draft.colorName.includes(name)} onChange={() => onToggle('colorName', name)} />
                                        <span>{label}</span>
                                    </label>
                                ))}
                            </div>
                        </fieldset>
                        {/* <div className="filter-field">
                    <label htmlFor="material-filter">الخامة</label>
                    <input id="material-filter" type="search" value={draft.material} onChange={(event) => onDraftChange({ ...draft, material: event.target.value })} placeholder="مثال: قطن" />
                </div> */}
                        {/* <div className="filter-field">
                    <label htmlFor="availability-filter">التوفر</label>
                    <select
                        id="availability-filter"
                        value={draft.inStock === undefined ? '' : String(draft.inStock)}
                        onChange={(event) =>
                            onDraftChange({
                                ...draft,
                                inStock: event.target.value === '' ? undefined : event.target.value === 'true',
                            })
                        }
                    >
                        <option value="">كل المنتجات</option>
                        <option value="true">متوفر</option>
                        <option value="false">غير متوفر</option>
                    </select>
                </div> */}
                        <div className="filter-field price-range">
                            <span className="filter-label">السعر (ج.م)</span>
                            <div>
                                <label className="visually-hidden" htmlFor="min-price">
                                    أقل سعر
                                </label>
                                <input
                                    id="min-price"
                                    type="number"
                                    min="0"
                                    inputMode="numeric"
                                    placeholder="من"
                                    value={draft.minPrice ?? ''}
                                    onChange={(event) => onPriceChange('minPrice', event.target.value)}
                                />
                                <label className="visually-hidden" htmlFor="max-price">
                                    أعلى سعر
                                </label>
                                <input
                                    id="max-price"
                                    type="number"
                                    min="0"
                                    inputMode="numeric"
                                    placeholder="إلى"
                                    value={draft.maxPrice ?? ''}
                                    onChange={(event) => onPriceChange('maxPrice', event.target.value)}
                                />
                            </div>
                        </div>
                        {/* <div className="filter-field filter-sort">
                    <label htmlFor="price-sort">ترتيب السعر</label>
                    <select
                        id="price-sort"
                        value={draft.sort ?? ''}
                        onChange={(event) =>
                            onDraftChange({
                                ...draft,
                                sort: event.target.value === '' ? undefined : (event.target.value as ProductQueryState['sort']),
                            })
                        }
                    >
                        <option value="">الترتيب الافتراضي</option>
                        <option value="price-asc">السعر: من الأقل للأعلى</option>
                        <option value="price-desc">السعر: من الأعلى للأقل</option>
                    </select>
                </div> */}
                    </div>

                    <div className="filter-actions">
                        <button type="submit" className="filter-apply">
                            تطبيق البحث
                        </button>
                        {/* <span className="filter-hint">استخدم المقاس واللون لتضييق النتائج بسرعة.</span> */}
                    </div>
                </form>
            )}
        </section>
    );
}

function getAppliedFilterLabels(filters: ProductQueryState) {
    const colorLabels = new Map<string, string>(colors);
    return [
        ...filters.size.map((size) => `المقاس: ${size}`),
        ...filters.colorName.map((color) => `اللون: ${colorLabels.get(color) ?? color}`),
        ...(filters.q ? [`بحث: ${filters.q}`] : []),
        ...(filters.material ? [`الخامة: ${filters.material}`] : []),
        ...(filters.inStock !== undefined ? [filters.inStock ? 'متوفر' : 'غير متوفر'] : []),
        ...(filters.minPrice !== undefined ? [`من ${filters.minPrice} ج.م`] : []),
        ...(filters.maxPrice !== undefined ? [`إلى ${filters.maxPrice} ج.م`] : []),
        ...(filters.sort ? [`ترتيب: ${filters.sort === 'price-asc' ? 'السعر من الأقل للأعلى' : 'السعر من الأعلى للأقل'}`] : []),
    ];
}
