'use client';

import { useState } from 'react';
import AvatarPicker from './AvatarPicker';

/**
 * Asks a guest for a display name (and, if they like, a drawn avatar) before they join a
 * board or quiz. With `onCancel` it edits the name and picture they already have.
 * @param {{
 *   onSubmit: (name: string, avatar: string | null) => void,
 *   onCancel?: () => void,
 *   initialName?: string,
 *   initialAvatar?: string | null,
 *   color?: string,
 * }} props
 */
export default function NamePrompt({
  onSubmit,
  onCancel,
  initialName = '',
  initialAvatar = null,
  color = '#78716c',
}) {
  const [name, setName] = useState(initialName);
  const [avatar, setAvatar] = useState(initialAvatar);
  const editing = Boolean(onCancel);
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink/30 p-4 backdrop-blur-sm"
      onKeyDown={(e) => e.key === 'Escape' && onCancel?.()}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) onSubmit(name, avatar);
        }}
        className="w-full max-w-sm rounded-card border border-line bg-paper p-6 shadow-float"
      >
        <h2 className="text-20 font-semibold text-ink">
          {editing ? 'Your name and picture' : 'Join this board'}
        </h2>
        <p className="mt-1 text-14 text-ink-muted">
          {editing
            ? 'Others on the board see these.'
            : 'Pick a name so others can see who is drawing.'}
        </p>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={32}
          placeholder="Your name"
          aria-label="Your name"
          data-testid="name-input"
          className="mt-4 h-12 w-full rounded-control border border-stone-300 bg-paper px-4 text-16 outline-none transition focus:border-ink focus:ring-4 focus:ring-lavender"
        />
        <p className="mt-4 text-14 font-medium text-ink-soft">
          Picture <span className="font-normal text-ink-muted">(optional)</span>
        </p>
        <div className="mt-2">
          <AvatarPicker
            value={avatar}
            onPick={setAvatar}
            letter={(name.trim() || '?').slice(0, 1).toUpperCase()}
            color={color}
          />
        </div>
        <p className="mt-2 text-12 text-ink-muted">Sign in to upload your own photo.</p>
        <div className="mt-4 flex gap-2">
          {editing && (
            <button
              type="button"
              onClick={onCancel}
              className="h-12 flex-1 rounded-control border border-line font-medium text-ink transition hover:bg-stone-50"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={!name.trim()}
            data-testid="name-submit"
            className="h-12 flex-1 rounded-control bg-primary font-semibold text-white shadow-primary transition hover:bg-primary-hover disabled:opacity-40 disabled:shadow-none"
          >
            {editing ? 'Save' : 'Join'}
          </button>
        </div>
      </form>
    </div>
  );
}
