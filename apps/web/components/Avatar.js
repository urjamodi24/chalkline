'use client';

import { useState } from 'react';
import { BUILTIN_AVATARS, builtinId, mediaPrefix, safeAvatar } from '@/lib/avatars';

const PREFIX = mediaPrefix(process.env.NEXT_PUBLIC_SUPABASE_URL);
const BG = Object.fromEntries(BUILTIN_AVATARS.map((a) => [a.id, a.bg]));

const eyes = (y = 30, dx = 8, r = 2.6, fill = '#292524') => (
  <>
    <circle cx={32 - dx} cy={y} r={r} fill={fill} />
    <circle cx={32 + dx} cy={y} r={r} fill={fill} />
  </>
);
const smile = (y = 38, w = 5) => (
  <path
    d={`M${32 - w} ${y}q${w} ${w * 0.8} ${w * 2} 0`}
    fill="none"
    stroke="#292524"
    strokeWidth="2"
    strokeLinecap="round"
  />
);

/** The drawn faces, each on a 64 × 64 canvas over its background colour. */
const FACES = {
  fox: (
    <>
      <path d="M14 14l10 14-12 4zM50 14l-10 14 12 4z" fill="#e8743b" />
      <path d="M12 30q20-18 40 0q-4 22-20 26q-16-4-20-26z" fill="#ef8a4c" />
      <path d="M20 38q12 4 12 18q-10-2-12-18zM44 38q-12 4-12 18q10-2 12-18z" fill="#fff7ef" />
      {eyes(33, 9)}
      <circle cx="32" cy="45" r="2.6" fill="#292524" />
    </>
  ),
  cat: (
    <>
      <path d="M15 12l4 18 12-8zM49 12l-4 18-12-8z" fill="#8b7bb8" />
      <circle cx="32" cy="36" r="19" fill="#a294cf" />
      {eyes(33, 8)}
      <path d="M30 39h4l-2 2.5z" fill="#f08aa4" />
      <path
        d="M14 38h9M14 43l9-2M50 38h-9M50 43l-9-2"
        stroke="#5b4e85"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {smile(42, 3)}
    </>
  ),
  bear: (
    <>
      <circle cx="17" cy="19" r="7" fill="#9a6b45" />
      <circle cx="47" cy="19" r="7" fill="#9a6b45" />
      <circle cx="32" cy="35" r="19" fill="#b5835a" />
      <ellipse cx="32" cy="42" rx="8" ry="6" fill="#e9cfb3" />
      {eyes(31, 8)}
      <ellipse cx="32" cy="39.5" rx="3" ry="2.2" fill="#292524" />
      {smile(43, 2.5)}
    </>
  ),
  panda: (
    <>
      <circle cx="17" cy="18" r="7" fill="#292524" />
      <circle cx="47" cy="18" r="7" fill="#292524" />
      <circle cx="32" cy="35" r="19" fill="#ffffff" />
      <ellipse cx="24" cy="32" rx="5" ry="6" fill="#292524" transform="rotate(-20 24 32)" />
      <ellipse cx="40" cy="32" rx="5" ry="6" fill="#292524" transform="rotate(20 40 32)" />
      {eyes(31, 8, 1.6, '#ffffff')}
      <ellipse cx="32" cy="40" rx="2.8" ry="2" fill="#292524" />
      {smile(43, 2.5)}
    </>
  ),
  owl: (
    <>
      <path d="M14 16l8 8M50 16l-8 8" stroke="#7a5a3a" strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="32" cy="37" rx="19" ry="20" fill="#9b7653" />
      <circle cx="24" cy="31" r="8" fill="#fff8ec" />
      <circle cx="40" cy="31" r="8" fill="#fff8ec" />
      {eyes(31, 8, 3.6)}
      <path d="M29 38h6l-3 5z" fill="#f2a93b" />
      <path d="M22 47q10 6 20 0" fill="none" stroke="#7a5a3a" strokeWidth="2" />
    </>
  ),
  frog: (
    <>
      <circle cx="21" cy="22" r="8" fill="#5fb85a" />
      <circle cx="43" cy="22" r="8" fill="#5fb85a" />
      <ellipse cx="32" cy="38" rx="21" ry="16" fill="#6cc566" />
      <circle cx="21" cy="21" r="4.5" fill="#ffffff" />
      <circle cx="43" cy="21" r="4.5" fill="#ffffff" />
      {eyes(21, 11, 2.3)}
      <path
        d="M20 40q12 9 24 0"
        fill="none"
        stroke="#2f6b2c"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="18" cy="37" r="2.5" fill="#f4a6a6" opacity="0.7" />
      <circle cx="46" cy="37" r="2.5" fill="#f4a6a6" opacity="0.7" />
    </>
  ),
  rabbit: (
    <>
      <ellipse cx="24" cy="15" rx="5" ry="12" fill="#f3f0ee" />
      <ellipse cx="40" cy="15" rx="5" ry="12" fill="#f3f0ee" />
      <ellipse cx="24" cy="16" rx="2.4" ry="8" fill="#f5b8c8" />
      <ellipse cx="40" cy="16" rx="2.4" ry="8" fill="#f5b8c8" />
      <circle cx="32" cy="38" r="17" fill="#f8f6f4" />
      {eyes(35, 7)}
      <path d="M30 41h4l-2 2.2z" fill="#f08aa4" />
      <path d="M32 43v3" stroke="#292524" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="21" cy="42" r="3" fill="#f5b8c8" opacity="0.6" />
      <circle cx="43" cy="42" r="3" fill="#f5b8c8" opacity="0.6" />
    </>
  ),
  penguin: (
    <>
      <ellipse cx="32" cy="36" rx="20" ry="21" fill="#2d3540" />
      <path d="M32 22q14 0 14 16q0 14-14 16q-14-2-14-16q0-16 14-16z" fill="#ffffff" />
      {eyes(33, 6)}
      <path d="M28 39h8l-4 4z" fill="#f2a93b" />
      <circle cx="21" cy="42" r="2.4" fill="#f4a6a6" opacity="0.7" />
      <circle cx="43" cy="42" r="2.4" fill="#f4a6a6" opacity="0.7" />
    </>
  ),
  lion: (
    <>
      <circle cx="32" cy="34" r="24" fill="#d98a2b" />
      <circle cx="32" cy="35" r="16" fill="#f5c45e" />
      {eyes(32, 6)}
      <path d="M29 38h6l-3 3z" fill="#7a4a1d" />
      {smile(42, 3)}
    </>
  ),
  koala: (
    <>
      <circle cx="15" cy="26" r="10" fill="#9aa1ad" />
      <circle cx="49" cy="26" r="10" fill="#9aa1ad" />
      <circle cx="15" cy="26" r="5.5" fill="#e6e8ec" />
      <circle cx="49" cy="26" r="5.5" fill="#e6e8ec" />
      <circle cx="32" cy="36" r="18" fill="#aeb4bf" />
      {eyes(32, 8)}
      <ellipse cx="32" cy="40" rx="4.5" ry="6" fill="#3a3f47" />
    </>
  ),
  robot: (
    <>
      <path d="M32 10v8" stroke="#6b7a99" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="32" cy="10" r="3" fill="#f97362" />
      <rect x="14" y="18" width="36" height="32" rx="9" fill="#8a9bc0" />
      <rect x="19" y="25" width="26" height="12" rx="6" fill="#1f2937" />
      <circle cx="26" cy="31" r="3" fill="#6ee7b7" />
      <circle cx="38" cy="31" r="3" fill="#6ee7b7" />
      <path
        d="M24 43h16"
        stroke="#1f2937"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray="2 3"
      />
    </>
  ),
  star: (
    <>
      <path
        d="M32 9l6.8 14.4 15.7 2-11.5 10.9 2.9 15.6L32 44.3l-13.9 7.6 2.9-15.6L9.5 25.4l15.7-2z"
        fill="#f6c343"
        stroke="#e0a91f"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {eyes(30, 5, 2.2)}
      {smile(35, 3)}
    </>
  ),
};

/** A drawn avatar on its own, for the picker. */
export function BuiltinFace({ id, className = 'h-full w-full' }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" fill={BG[id]} />
      {FACES[id]}
    </svg>
  );
}

/**
 * A person's picture: their photo, their drawn avatar, or the first letter of their name on
 * their colour. Avatars from other people are checked first (see lib/avatars.js).
 * @param {{ user: { name?: string, color?: string, avatar?: string | null }, className?: string, title?: string }} props
 */
export default function Avatar({ user, className = 'h-8 w-8 text-12', title, ...rest }) {
  const avatar = safeAvatar(user?.avatar, PREFIX);
  const [brokenSrc, setBrokenSrc] = useState(null);
  const id = builtinId(avatar);
  const photo = avatar && !id && brokenSrc !== avatar ? avatar : null;
  const letter = (user?.name || '?').slice(0, 1).toUpperCase();

  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full font-semibold text-white ${className}`}
      style={{ background: id ? BG[id] : user?.color || '#4f46e5' }}
      title={title}
      data-avatar={id ? `builtin:${id}` : photo ? 'photo' : 'letter'}
      {...rest}
    >
      {id ? (
        <BuiltinFace id={id} />
      ) : photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- small, already-sized uploads
        <img
          src={photo}
          alt=""
          className="h-full w-full object-cover"
          referrerPolicy="no-referrer"
          onError={() => setBrokenSrc(photo)}
        />
      ) : (
        <span aria-hidden="true">{letter}</span>
      )}
    </span>
  );
}
