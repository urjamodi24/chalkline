/**
 * Pictures in quizzes and flashcards.
 *
 * An image is `{ src, alt }`. `src` is either
 * - an https URL (signed-in people upload to Supabase Storage), or
 * - a small `data:` URL kept inside the quiz or deck itself (guests, or when uploads fail).
 *
 * Data URLs travel inside the document, and the sync server takes at most 2 MB per message,
 * so each one is capped and so is their total per quiz or deck.
 * The sync server has its own copy of these checks (apps/sync/src/grading.js).
 */

/** Characters in one data: URL, about 150 KB of picture. */
export const MAX_INLINE_IMAGE = 200_000;
/** Characters of data: URLs in one quiz or deck. */
export const MAX_INLINE_TOTAL = 1_200_000;
export const MAX_IMAGE_URL = 2000;
export const MAX_ALT = 300;

const DATA_URL = /^data:image\/(webp|jpeg|png|gif);base64,[A-Za-z0-9+/]+={0,2}$/;

/** True for an https URL or a small data: URL of a webp, jpeg, png or gif picture. */
export function isImageSrc(src) {
  if (typeof src !== 'string') return false;
  if (src.startsWith('data:')) return src.length <= MAX_INLINE_IMAGE && DATA_URL.test(src);
  if (src.length > MAX_IMAGE_URL) return false;
  try {
    return new URL(src).protocol === 'https:';
  } catch {
    return false;
  }
}

/** True for `{ src, alt? }` with a usable src and alt text of at most MAX_ALT characters. */
export function isImage(value) {
  return (
    !!value &&
    typeof value === 'object' &&
    isImageSrc(value.src) &&
    (value.alt === undefined || (typeof value.alt === 'string' && value.alt.length <= MAX_ALT))
  );
}

/**
 * Multiple-choice options are plain text, or `{ text, image }` once a picture is added.
 * These read either kind, so nothing else needs to know which it is.
 */
export function optionText(option) {
  if (typeof option === 'string') return option;
  return typeof option?.text === 'string' ? option.text : '';
}

/** The option's picture, or null. */
export function optionImage(option) {
  return option && typeof option === 'object' && option.image ? option.image : null;
}

/** The option with new text, kept as a plain string while it has no picture. */
export function withOptionText(option, text) {
  const image = optionImage(option);
  return image ? { text, image } : text;
}

/** The option with a new picture (or none, given null), plain text again without one. */
export function withOptionImage(option, image) {
  const text = optionText(option);
  return image ? { text, image } : text;
}

/** Characters of data: URLs anywhere inside a value, to keep a quiz or deck under the cap. */
export function inlineImageSize(value) {
  if (typeof value === 'string') return value.startsWith('data:image/') ? value.length : 0;
  if (Array.isArray(value)) return value.reduce((n, v) => n + inlineImageSize(v), 0);
  if (value && typeof value === 'object') {
    return Object.values(value).reduce((n, v) => n + inlineImageSize(v), 0);
  }
  return 0;
}
