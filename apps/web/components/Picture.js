/**
 * A picture from a quiz or flashcard. Its src is a Storage URL or a data: URL that was
 * checked by isImage (packages/shared/src/images.js), so a plain <img> is used:
 * next/image would need every possible host listed in advance.
 * @param {object} p
 * @param {{ src: string, alt?: string } | null | undefined} p.image
 * @param {string} [p.className]
 */
export default function Picture({ image, className = '' }) {
  if (!image?.src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={image.src}
      alt={image.alt || ''}
      loading="lazy"
      draggable={false}
      className={`object-contain ${className}`}
    />
  );
}
