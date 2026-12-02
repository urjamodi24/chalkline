'use client';

import { useState } from 'react';

/** Asks a guest for a display name before they join a board. */
export default function NamePrompt({ onSubmit }) {
  const [name, setName] = useState('');
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-stone-900/30 p-4 backdrop-blur-sm">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) onSubmit(name);
        }}
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
      >
        <h2 className="text-lg font-semibold text-stone-900">Join this board</h2>
        <p className="mt-1 text-sm text-stone-500">Pick a name so others can see who is drawing.</p>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={32}
          placeholder="Your name"
          aria-label="Your name"
          data-testid="name-input"
          className="mt-4 w-full rounded-xl border border-stone-300 px-3 py-2 outline-none focus:border-stone-900"
        />
        <button
          type="submit"
          disabled={!name.trim()}
          data-testid="name-submit"
          className="mt-3 w-full rounded-xl bg-stone-900 py-2 font-medium text-white disabled:opacity-40"
        >
          Join
        </button>
      </form>
    </div>
  );
}
