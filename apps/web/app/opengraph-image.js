import { ImageResponse } from 'next/og';

export const alt = 'Chalkline: a shared whiteboard for live lessons, with stroke-by-stroke replay';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** The picture shown when a Chalkline link is shared in chat apps and social sites. */
export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 80,
        background: '#faf8f5',
        color: '#1a1b2e',
        position: 'relative',
      }}
    >
      {/* A loose chalk stroke in the top-right corner, echoing the logo, clear of the text. */}
      <svg
        width="460"
        height="300"
        viewBox="0 0 620 420"
        style={{ position: 'absolute', right: 30, top: 20 }}
      >
        <path
          d="M20 300c90-180 150-240 210-150s90 120 150 0 120-180 180-90"
          fill="none"
          stroke="#e0e7ff"
          strokeWidth="44"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="570" cy="360" r="26" fill="#ffe4de" />
      </svg>

      <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
        <svg width="88" height="88" viewBox="0 0 32 32">
          <rect width="32" height="32" rx="9" fill="#4f46e5" />
          <path
            d="M7 20c3-6 5-8 7-5s3 4 5 0 4-6 6-3"
            fill="none"
            stroke="white"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="25" cy="23" r="2" fill="#f97362" />
        </svg>
        {/* ImageResponse only has a regular-weight font, so size does the work, not weight. */}
        <div style={{ fontSize: 56, letterSpacing: -1 }}>Chalkline</div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 900 }}>
        <div style={{ fontSize: 76, lineHeight: 1.05, letterSpacing: -2 }}>
          Teach live. Replay every stroke.
        </div>
        <div style={{ fontSize: 34, color: '#475569', lineHeight: 1.3 }}>
          A free shared whiteboard with flashcards, quizzes and stroke-by-stroke replay.
        </div>
      </div>
    </div>,
    size,
  );
}
