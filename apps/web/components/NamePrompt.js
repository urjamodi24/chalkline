'use client';

import { useState } from 'react';

/** Asks a guest for a display name before they join a board. */
export default function NamePrompt({ onSubmit }) {
  const [name, setName] = useState('');
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/30 p-4 backdrop-blur-sm">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) onSubmit(name);
        }}
        className="w-full max-w-sm rounded-card border border-line bg-paper p-6 shadow-float"
      >
        <h2 className="text-20 font-semibold text-ink">Join this board</h2>
        <p className="mt-1 text-14 text-ink-muted">Pick a name so others can see who is drawing.</p>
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
        <button
          type="submit"
          disabled={!name.trim()}
          data-testid="name-submit"
          className="mt-3 h-12 w-full rounded-control bg-primary font-semibold text-white shadow-primary transition hover:bg-primary-hover disabled:opacity-40 disabled:shadow-none"
        >
          Join
        </button>
      </form>
    </div>
  );
}
