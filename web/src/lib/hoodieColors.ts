/**
 * Shared color-to-asset mapping for the 5 H404DY winter hoodies.
 */

export const HOODIE_COLOR_IMAGES: Record<string, string> = {
  Black: '/assets/black-hoodie.jpeg',
  Green: '/assets/green-hoodie.jpeg',
  Yellow: '/assets/yellow-hoodie.jpeg',
  Gray: '/assets/gray-hoodie.jpeg',
  Blue: '/assets/blue-hoodie.jpeg',
};

/**
 * Resolves the image URL for a given product color, falling back to the
 * canonical 5-hoodie asset map and then the product's primary image.
 */
export function resolveColorImage(
  color: { name: string; image?: string } | undefined,
  fallbackImage: string,
): string {
  if (color?.image) return color.image;
  if (color?.name && HOODIE_COLOR_IMAGES[color.name]) {
    return HOODIE_COLOR_IMAGES[color.name];
  }
  return fallbackImage;
}
