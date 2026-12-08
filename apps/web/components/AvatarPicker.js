'use client';

import { useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { BUILTIN_AVATARS, builtinAvatar } from '@/lib/avatars';
import { ACCEPTED_TYPES } from '@/lib/images';
import { BuiltinFace } from './Avatar';

/**
 * Pick a drawn avatar, upload a photo (signed-in people only), or go back to the letter.
 * @param {{
 *   value: string | null,
 *   onPick: (avatar: string | null) => void,
 *   onUpload?: (file: File) => Promise<void>,
 *   letter: string,
 *   color: string,
 * }} props
 */
export default function AvatarPicker({ value, onPick, onUpload, letter, color }) {
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const ring = (on) =>
    on ? 'ring-2 ring-stone-900 ring-offset-1' : 'ring-1 ring-stone-200 hover:ring-stone-400';

  const upload = async (file) => {
    if (!file || !onUpload) return;
    setBusy(true);
    setError(null);
    try {
      await onUpload(file);
    } catch (err) {
      setError(err?.message || 'The photo could not be uploaded.');
    } finally {
      setBusy(false);
    }
  };

  const isPhoto = Boolean(value && !value.startsWith('builtin:'));

  return (
    <div data-testid="avatar-picker">
      <div className="grid grid-cols-7 gap-1.5" role="radiogroup" aria-label="Picture">
        <button
          type="button"
          role="radio"
          aria-checked={!value}
          aria-label="No picture, use my initial"
          title="Use my initial"
          onClick={() => onPick(null)}
          className={`grid aspect-square place-items-center rounded-full text-12 font-semibold text-white ${ring(!value)}`}
          style={{ background: color }}
        >
          {letter}
        </button>
        {BUILTIN_AVATARS.map((a) => {
          const v = builtinAvatar(a.id);
          return (
            <button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={value === v}
              aria-label={a.label}
              title={a.label}
              data-testid={`avatar-${a.id}`}
              onClick={() => onPick(v)}
              className={`aspect-square overflow-hidden rounded-full ${ring(value === v)}`}
            >
              <BuiltinFace id={a.id} />
            </button>
          );
        })}
      </div>
      {onUpload && (
        <>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            data-testid="avatar-upload"
            className={`mt-2 flex w-full items-center justify-center gap-2 rounded-lg border px-2 py-1.5 text-sm text-stone-700 hover:bg-stone-50 disabled:opacity-50 ${
              isPhoto ? 'border-stone-900' : 'border-stone-300'
            }`}
          >
            <Camera size={15} aria-hidden="true" />
            {busy ? 'Uploading…' : isPhoto ? 'Change photo' : 'Upload a photo'}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept={ACCEPTED_TYPES}
            className="hidden"
            data-testid="avatar-file"
            onChange={(e) => {
              upload(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </>
      )}
      {error && (
        <p role="alert" className="mt-1.5 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
