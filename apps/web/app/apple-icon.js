import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

/** Home-screen icon for iPhone and iPad: the logo mark on a full square. */
export default function AppleIcon() {
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', background: '#4f46e5' }}>
      <svg width="180" height="180" viewBox="0 0 32 32">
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
    </div>,
    size,
  );
}
