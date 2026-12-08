'use client';

import { MAX_INLINE_IMAGE, MAX_ALT, randomId } from '@chalkline/shared';
import { supabase } from './supabase';

/**
 * Turning a chosen, pasted or dropped file into a picture for a quiz or flashcard.
 *
 * Every picture is shrunk in the browser first and saved as WebP (JPEG where the browser
 * cannot make WebP). Then:
 * - signed in: uploaded to the Supabase Storage bucket `media`, in the person's own folder
 *   (migration 0005), and the quiz or deck keeps only its URL;
 * - guests, or when the upload fails: shrunk further and kept inside the quiz or deck as a
 *   small data URL, so everyone with the link still sees it.
 * See packages/shared/src/images.js for the limits.
 */

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_TYPES = 'image/png,image/jpeg,image/webp,image/gif';
const BUCKET = 'media';
const UPLOAD_SIDE = 1200;
/** Long side and quality to try, in turn, until a kept-inside picture is small enough. */
const INLINE_STEPS = [
  [800, 0.8],
  [800, 0.6],
  [600, 0.6],
  [480, 0.5],
  [360, 0.5],
];

/** A problem worth showing to the person, as opposed to a bug. */
export class ImageError extends Error {}

async function readBitmap(file) {
  try {
    return await createImageBitmap(file);
  } catch {
    throw new ImageError('That picture could not be read. Try a PNG, JPEG or WebP file.');
  }
}

function canvasBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** The picture scaled to fit `maxSide`, as WebP, or JPEG where WebP is not supported. */
async function encode(bitmap, maxSide, quality) {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const webp = await canvasBlob(canvas, 'image/webp', quality);
  if (webp?.type === 'image/webp') return webp;
  // JPEG has no transparency: put the picture on white rather than black.
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const jpeg = await canvasBlob(canvas, 'image/jpeg', quality);
  if (!jpeg) throw new ImageError('This browser could not shrink the picture.');
  return jpeg;
}

function dataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** A starting description from the file name: "red-blood_cell.png" becomes "red blood cell". */
export function altFromName(name) {
  return String(name || '')
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .trim()
    .slice(0, MAX_ALT);
}

async function upload(bitmap, userId) {
  const blob = await encode(bitmap, UPLOAD_SIDE, 0.82);
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${userId}/${randomId(16)}.${ext}`;
  const bucket = supabase.storage.from(BUCKET);
  const { error } = await bucket.upload(path, blob, {
    contentType: blob.type,
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) {
    console.warn('Picture upload failed; keeping it inside the document instead.', error.message);
    return null;
  }
  return bucket.getPublicUrl(path).data.publicUrl;
}

async function inline(bitmap) {
  for (const [side, quality] of INLINE_STEPS) {
    const url = await dataUrl(await encode(bitmap, side, quality));
    if (url.length <= MAX_INLINE_IMAGE) return url;
  }
  throw new ImageError('That picture could not be made small enough. Try a simpler one.');
}

const AVATAR_SIDE = 256;
const AVATAR_MAX_BYTES = 200 * 1024;

/** The middle square of the picture, `side` × `side`, as WebP (or JPEG). */
async function encodeSquare(bitmap, side, quality) {
  const crop = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.min(side, crop);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(
    bitmap,
    (bitmap.width - crop) / 2,
    (bitmap.height - crop) / 2,
    crop,
    crop,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  const webp = await canvasBlob(canvas, 'image/webp', quality);
  if (webp?.type === 'image/webp') return webp;
  const jpeg = await canvasBlob(canvas, 'image/jpeg', quality);
  if (!jpeg) throw new ImageError('This browser could not shrink the picture.');
  return jpeg;
}

/**
 * Uploads a profile photo: the middle square, at most 256 × 256 and under 200 KB, into the
 * person's own folder of the `media` bucket.
 * @param {File} file
 * @param {string} userId
 * @returns {Promise<string>} the photo's public URL
 */
export async function uploadAvatar(file, userId) {
  if (!supabase || !userId) throw new ImageError('Sign in to upload a photo.');
  if (!file || !file.type?.startsWith('image/'))
    throw new ImageError('That file is not a picture.');
  if (file.size > MAX_FILE_BYTES) {
    throw new ImageError('That picture is over 5 MB. Choose a smaller one.');
  }
  const bitmap = await readBitmap(file);
  let blob;
  try {
    for (const quality of [0.85, 0.7, 0.55]) {
      blob = await encodeSquare(bitmap, AVATAR_SIDE, quality);
      if (blob.size <= AVATAR_MAX_BYTES) break;
    }
  } finally {
    bitmap.close?.();
  }
  if (blob.size > AVATAR_MAX_BYTES) {
    throw new ImageError('That picture could not be made small enough. Try another one.');
  }
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${userId}/avatar-${randomId(12)}.${ext}`;
  const bucket = supabase.storage.from(BUCKET);
  const { error } = await bucket.upload(path, blob, {
    contentType: blob.type,
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) throw new ImageError('The photo could not be uploaded. Try again in a moment.');
  return bucket.getPublicUrl(path).data.publicUrl;
}

/** Deletes an earlier uploaded profile photo. Failures are only logged. */
export async function removeAvatarFile(url, userId) {
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const at = typeof url === 'string' ? url.indexOf(marker) : -1;
  if (!supabase || !userId || at < 0) return;
  const path = url.slice(at + marker.length);
  if (!path.startsWith(`${userId}/avatar-`)) return;
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) console.warn('Could not delete the old profile photo', error.message);
}

/**
 * Makes a picture from a file.
 * @param {File} file
 * @param {{ userId?: string | null }} [opts]  signed-in people's pictures are uploaded
 * @returns {Promise<{ src: string, alt: string }>}
 */
export async function prepareImage(file, { userId = null } = {}) {
  if (!file || !file.type?.startsWith('image/')) {
    throw new ImageError('That file is not a picture.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new ImageError('That picture is over 5 MB. Choose a smaller one.');
  }
  const bitmap = await readBitmap(file);
  try {
    const alt = altFromName(file.name);
    const url = userId && supabase ? await upload(bitmap, userId) : null;
    return { src: url || (await inline(bitmap)), alt };
  } finally {
    bitmap.close?.();
  }
}
