/**
 * Sizing algorithm and product measurement data for the PDP.
 * Defines color variants, garment dimensions per size, and the heuristic that
 * maps body height/weight plus fit preference to a recommended size.
 */

/**
 * Preferred fit style for the hoodie.
 * `boxy` is the original relaxed cut, `regular` is closer to the body,
 * and `oversized` is intentionally very loose.
 */
export type FitPreference = 'boxy' | 'regular' | 'oversized'

/**
 * Result of the sizing algorithm.
 * Includes the chosen size, its chest range label, and a human-readable reason.
 */
export interface SizeRecommendation {
  size: 'S' | 'M' | 'L' | 'XL'
  chestRange: string
  reasoning: string
}

/**
 * Available PDP color variants.
 * Each entry provides a stable key, Arabic name/short label, swatch hex, and image.
 */
export const PDP_VARIANTS = [
  { key: 'black', name: 'أسود', short: 'أسود', hex: '#1b1c1b', image: '/assets/black-hoodie.jpeg' },
  { key: 'green', name: 'أخضر', short: 'أخضر', hex: '#2f5d3a', image: '/assets/green-hoodie.jpeg' },
  { key: 'yellow', name: 'أصفر', short: 'أصفر', hex: '#e0b422', image: '/assets/yellow-hoodie.jpeg' },
  { key: 'gray', name: 'رمادي', short: 'رمادي', hex: '#7c8086', image: '/assets/gray-hoodie.jpeg' },
  { key: 'blue', name: 'أزرق', short: 'أزرق', hex: '#25578f', image: '/assets/blue-hoodie.jpeg' },
] as const

/**
 * Garment measurements and stock metadata for each size.
 * Values are display strings in centimeters; `disabled` marks sold-out sizes,
 * and `stockKind` drives the stock styling in the UI.
 */
export const GARMENT_DIMENSIONS = [
  { size: 'S', label: 'S', labelAr: 'سمول', chest: '92–98 سم', flatChest: '60 سم', length: '68 سم', shoulder: '56 سم', sleeve: '59 سم', stockNote: 'متبقي 3 قطع', stockKind: 'low' as const, disabled: false },
  { size: 'M', label: 'M', labelAr: 'وسط', chest: '100–106 سم', flatChest: '62 سم', length: '70 سم', shoulder: '58 سم', sleeve: '60 سم', stockNote: 'متوفر بالمخزن', stockKind: 'ok' as const, disabled: false },
  { size: 'L', label: 'L', labelAr: 'لارج', chest: '108–114 سم', flatChest: '65 سم', length: '72 سم', shoulder: '61 سم', sleeve: '62 سم', stockNote: 'متبقي قطعتين فقط', stockKind: 'low' as const, disabled: false },
  { size: 'XL', label: 'XL', labelAr: 'إكس لارج', chest: '116–124 سم', flatChest: '68 سم', length: '74 سم', shoulder: '64 سم', sleeve: '63 سم', stockNote: 'نفد من المخزن', stockKind: 'out' as const, disabled: true },
]

/**
 * Recommends a hoodie size from body measurements and fit preference.
 *
 * Invalid or non-positive inputs fall back to 180 cm / 78 kg before computing
 * BMI. The algorithm then applies ordered rules:
 * - Light builds (`weight < 65` or low BMI with shorter height) map to S, or M
 *   when the user prefers oversized.
 * - Mid builds (`weight <= 82` and BMI < 26) map to M for regular, L for
 *   oversized, and L/M for boxy depending on height (>185) or weight (>78).
 * - Heavier builds (`weight <= 96` or BMI < 29) map to L, or XL for oversized.
 * - All others map to XL.
 *
 * @param heightCm Body height in centimeters; defaults to 180 when invalid.
 * @param weightKg Body weight in kilograms; defaults to 78 when invalid.
 * @param fit Preferred fit style, used to bias the recommendation looser or closer.
 * @returns The recommended size, its chest range string, and an Arabic reasoning text.
 */
export function calculateSizeRecommendation(
  heightCm: number,
  weightKg: number,
  fit: FitPreference,
): SizeRecommendation {
  const h = Number.isFinite(heightCm) && heightCm > 0 ? heightCm : 180
  const w = Number.isFinite(weightKg) && weightKg > 0 ? weightKg : 78
  const bmi = w / ((h / 100) * (h / 100))

  let size: 'S' | 'M' | 'L' | 'XL' = 'M'
  if (w < 65 || (bmi < 21 && h < 172)) {
    size = fit === 'oversized' ? 'M' : 'S'
  } else if (w <= 82 && bmi < 26) {
    if (fit === 'boxy') size = h > 185 || w > 78 ? 'L' : 'M'
    else if (fit === 'regular') size = 'M'
    else size = 'L'
  } else if (w <= 96 || bmi < 29) {
    size = fit === 'oversized' ? 'XL' : 'L'
  } else {
    size = 'XL'
  }

  const chestRanges: Record<'S' | 'M' | 'L' | 'XL', string> = {
    S: '92–98 سم',
    M: '100–106 سم',
    L: '108–114 سم',
    XL: '116–124 سم',
  }

  const reasonings: Record<'S' | 'M' | 'L' | 'XL', string> = {
    S: 'مناسب لطولك ووزنك لمنحك قصّة متناسقة وأكتاف ساقطة بشكل مريح دون طول مفرط.',
    M: 'خيار مثالي لقصّة مريحة ومتوازنة توفر وسع صدر كافي (100–106 سم) وسقوط كتف انسيابي.',
    L: 'لقصّة بوكسي عصرية رحبة مع سقطة كتف طبيعية 4 سم ومحيط صدر مريح (108–114 سم) دون تكتل عند الخصر.',
    XL: 'لأقصى درجات الراحة والوسع الأوفرسايز الرحب جداً، يرجى ملاحظة أن المخزون محدود.',
  }

  return {
    size,
    chestRange: chestRanges[size],
    reasoning: reasonings[size],
  }
}
