/**
 * Page metadata for links people share (boards, decks, quizzes), so the link
 * preview in chat apps says what the link opens rather than the generic tagline.
 * A page's own openGraph replaces the root one, so the preview image from
 * app/opengraph-image.js has to be named again here.
 */
const image = {
  url: '/opengraph-image',
  width: 1200,
  height: 630,
  alt: 'Chalkline: a shared whiteboard for live lessons, with stroke-by-stroke replay',
};

export function shareMetadata(title, description) {
  return {
    title,
    description,
    openGraph: { title, description, siteName: 'Chalkline', type: 'website', images: [image] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}
