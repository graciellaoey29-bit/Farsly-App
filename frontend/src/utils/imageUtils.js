/**
 * Image URL Resolution and Fallback Utility for Farsly
 * Handles:
 * 1. Base64 data URLs (e.g., data:image/png;base64,...) -> returned as-is
 * 2. Absolute HTTP/HTTPS URLs -> returned as-is
 * 3. Backend uploads (e.g., /uploads/filename.jpg) -> prepends API_BASE URL
 * 4. Local static assets (e.g., /assets/images/salmon.jpg) -> prepends Vite BASE_URL
 * 5. Clean SVG fallback when image is missing or invalid
 */

export const DEFAULT_FOOD_PLACEHOLDER =
  "data:image/svg+xml;charset=UTF-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 300' fill='%23EDE6DC'%3E%3Crect width='400' height='300' fill='%23EDE6DC'/%3E%3Cg fill='%2374827A' opacity='0.7'%3E%3Ccircle cx='200' cy='130' r='50' fill='none' stroke='%2374827A' stroke-width='6'/%3E%3Cpath d='M175 140 Q200 110 225 140' fill='none' stroke='%2374827A' stroke-width='5' stroke-linecap='round'/%3E%3Cpath d='M200 85 V70 M190 75 Q200 65 210 75' fill='none' stroke='%2374827A' stroke-width='4' stroke-linecap='round'/%3E%3Cpath d='M150 185 H250' stroke='%2374827A' stroke-width='4' stroke-linecap='round'/%3E%3C/g%3E%3Ctext x='200' y='230' font-family='sans-serif' font-size='15' font-weight='600' fill='%2320372F' text-anchor='middle' opacity='0.75'%3EFARSLY%3C/text%3E%3C/svg%3E";

/**
 * Resolves any image source to a valid URL string.
 *
 * @param {string|null|undefined} image - The raw image path, URL, or data URL
 * @param {string} [fallback=DEFAULT_FOOD_PLACEHOLDER] - Fallback to return if image is empty
 * @returns {string} The resolved URL or fallback
 */
export function resolveImageUrl(image, fallback = DEFAULT_FOOD_PLACEHOLDER) {
  if (!image || typeof image !== 'string') {
    return fallback;
  }

  const trimmed = image.trim();
  if (!trimmed) {
    return fallback;
  }

  // 1. Base64 data URLs: return untouched
  if (trimmed.startsWith('data:image/')) {
    return trimmed;
  }

  // 2. Full HTTP or HTTPS URLs or Blob URLs: return untouched
  if (/^(https?:|blob:)/i.test(trimmed)) {
    return trimmed;
  }

  // 3. Backend uploads (e.g. /uploads/... or uploads/...)
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('uploads/')) {
    const apiBase = (import.meta.env.VITE_API_URL || 'https://farsly-api.kotaawan.net').trim().replace(/\/+$/, '');
    const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    return `${apiBase}${cleanPath}`;
  }

  // 4. Local frontend assets in public/ (e.g. /assets/images/... or assets/images/...)
  const baseUrl = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '') + '/';
  const cleanPath = trimmed.replace(/^\/+/, '');
  return `${baseUrl}${cleanPath}`;
}
