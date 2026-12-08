/**
 * Profile pictures.
 *
 * An avatar is stored as one string, in `profiles.avatar_url` for signed-in people (migration
 * 0007) and with the guest's name in this browser for guests:
 * - `builtin:<id>`: one of the drawn avatars below (components/Avatar.js draws them);
 * - a URL of a photo the person uploaded to their own folder in the Supabase `media` bucket.
 * Anything else, or nothing, falls back to the first letter of the name on the person's colour.
 *
 * Other people's avatars reach us through board presence, which anyone can write to, so
 * every value is checked with `safeAvatar` before it is shown.
 */

/** The drawn avatars, in the order the picker shows them. */
export const BUILTIN_AVATARS = [
  { id: 'fox', label: 'Fox', bg: '#fde2c8' },
  { id: 'cat', label: 'Cat', bg: '#e7e0f7' },
  { id: 'bear', label: 'Bear', bg: '#f1e4d3' },
  { id: 'panda', label: 'Panda', bg: '#dff1e7' },
  { id: 'owl', label: 'Owl', bg: '#e3ecf8' },
  { id: 'frog', label: 'Frog', bg: '#e4f4d4' },
  { id: 'rabbit', label: 'Rabbit', bg: '#fbe3ea' },
  { id: 'penguin', label: 'Penguin', bg: '#dceef6' },
  { id: 'lion', label: 'Lion', bg: '#fdf0c7' },
  { id: 'koala', label: 'Koala', bg: '#e8eaee' },
  { id: 'robot', label: 'Robot', bg: '#dde3f0' },
  { id: 'star', label: 'Star', bg: '#fff1cc' },
];

const BUILTIN_IDS = new Set(BUILTIN_AVATARS.map((a) => a.id));
export const MAX_AVATAR_LENGTH = 500;

/** The value stored for a drawn avatar. */
export const builtinAvatar = (id) => `builtin:${id}`;

/** The drawn avatar's id, or null when the value is not a known drawn avatar. */
export function builtinId(value) {
  if (typeof value !== 'string' || !value.startsWith('builtin:')) return null;
  const id = value.slice('builtin:'.length);
  return BUILTIN_IDS.has(id) ? id : null;
}

/** Where uploaded avatars live: `<supabase url>/storage/v1/object/public/media/`. */
export function mediaPrefix(supabaseUrl) {
  if (!supabaseUrl) return null;
  return `${String(supabaseUrl).replace(/\/+$/, '')}/storage/v1/object/public/media/`;
}

/**
 * The avatar if it is safe to show, otherwise null (show the letter instead).
 * Photos are only accepted from our own `media` bucket, so a board visitor cannot make
 * everyone's browser load a picture from a server of their choosing.
 * @param {unknown} value
 * @param {string | null} prefix  from `mediaPrefix`
 */
export function safeAvatar(value, prefix) {
  if (typeof value !== 'string' || !value || value.length > MAX_AVATAR_LENGTH) return null;
  if (builtinId(value)) return value;
  if (!prefix || !value.startsWith(prefix)) return null;
  const rest = value.slice(prefix.length);
  // <user id>/<file>.<ext>, nothing that could climb out of the folder or add a query
  return /^[0-9a-f-]{36}\/[A-Za-z0-9_-]{1,64}\.(webp|jpg|jpeg|png)$/.test(rest) ? value : null;
}

/** Only drawn avatars for guests: they cannot upload. */
export const safeGuestAvatar = (value) => (builtinId(value) ? value : null);
