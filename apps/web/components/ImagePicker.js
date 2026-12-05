'use client';

import { useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { MAX_ALT } from '@chalkline/shared';
import { useAuth } from '@/lib/auth';
import { ACCEPTED_TYPES, ImageError, prepareImage } from '@/lib/images';
import Picture from './Picture';

/**
 * Adds, shows, describes and removes one picture. Choose a file, paste one (with the button
 * focused) or drop one on it. Used by the quiz builder and the deck editor.
 *
 * @param {object} p
 * @param {{ src: string, alt?: string } | null | undefined} p.image
 * @param {(image: { src: string, alt: string } | null) => void} p.onChange
 * @param {string} p.label  what the picture is for, e.g. "picture for option 2"
 * @param {number} [p.inlineLeft]  characters of data: URL this quiz or deck can still hold
 * @param {boolean} [p.compact]  an icon-only button, for options and card sides
 * @param {boolean} [p.disabled]
 * @param {string} [p.testId]
 */
export default function ImagePicker({
  image,
  onChange,
  label,
  inlineLeft = Infinity,
  compact = false,
  disabled = false,
  testId = 'image',
}) {
  const { status, user } = useAuth();
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [dragging, setDragging] = useState(false);

  const add = async (file) => {
    if (!file || disabled || busy) return;
    setBusy(true);
    setError(null);
    try {
      const next = await prepareImage(file, { userId: status === 'signedIn' ? user.id : null });
      if (next.src.startsWith('data:') && next.src.length > inlineLeft) {
        throw new ImageError(
          status === 'signedIn'
            ? 'This has as many pictures as it can hold right now. Remove one to add another.'
            : 'This has as many pictures as a guest can add. Sign in to add more, or remove one.',
        );
      }
      onChange(next);
    } catch (err) {
      setError(err instanceof ImageError ? err.message : 'That picture could not be added.');
      if (!(err instanceof ImageError)) console.error(err);
    } finally {
      setBusy(false);
    }
  };

  const fileInput = (
    <input
      ref={inputRef}
      type="file"
      accept={ACCEPTED_TYPES}
      className="hidden"
      data-testid={`${testId}-file`}
      onChange={(e) => {
        add(e.target.files?.[0]);
        e.target.value = '';
      }}
    />
  );
  const errorText = error && (
    <p className="mt-1 text-xs text-red-700" role="alert">
      {error}
    </p>
  );

  if (image?.src) {
    return (
      <div className={compact ? 'grid gap-1.5' : 'flex items-start gap-3'} data-testid={testId}>
        <div className="relative shrink-0">
          <Picture
            image={image}
            className={`rounded-lg border border-stone-200 bg-stone-50 ${compact ? 'h-20 w-full' : 'h-28 w-40'}`}
          />
          {!disabled && (
            <button
              type="button"
              onClick={() => onChange(null)}
              aria-label={`Remove ${label}`}
              data-testid={`${testId}-remove`}
              className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full border border-stone-200 bg-white text-stone-500 shadow-sm hover:text-red-600"
            >
              <X size={14} />
            </button>
          )}
        </div>
        <input
          value={image.alt || ''}
          onChange={(e) => onChange({ ...image, alt: e.target.value.slice(0, MAX_ALT) })}
          readOnly={disabled}
          placeholder="Describe the picture"
          aria-label={`Describe the ${label}`}
          data-testid={`${testId}-alt`}
          className={`min-w-0 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-indigo-400 ${compact ? 'w-full' : 'flex-1'}`}
        />
      </div>
    );
  }

  if (disabled) return null;

  return (
    <div
      onPaste={(e) => {
        const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith('image/'));
        if (file) {
          e.preventDefault();
          add(file);
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        add(e.dataTransfer?.files?.[0]);
      }}
    >
      {fileInput}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        aria-label={`Add ${label}`}
        title={`Add ${label} (or paste or drop one here)`}
        data-testid={`${testId}-add`}
        className={`flex items-center gap-1.5 rounded-lg border border-dashed text-sm font-medium transition disabled:opacity-60 ${
          dragging
            ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
            : 'border-stone-300 text-stone-500 hover:border-indigo-400 hover:text-indigo-600'
        } ${compact ? 'h-9 w-9 justify-center' : 'px-3 py-1.5'}`}
      >
        {busy ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />}
        {!compact && (busy ? 'Adding picture…' : 'Add picture')}
      </button>
      {errorText}
    </div>
  );
}
