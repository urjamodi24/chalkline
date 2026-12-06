'use client';

import { useState } from 'react';
import { Mail } from 'lucide-react';
import { supabase } from '@/lib/supabase';

/**
 * Only same-site paths are allowed as the page to return to after signing in.
 * The path is resolved the way the browser would resolve it, because browsers treat
 * "/\evil.com" and "/<tab>/evil.com" like "//evil.com", a different site.
 */
export function safeNext(next) {
  const fallback = '/boards';
  if (typeof next !== 'string' || !next.startsWith('/')) return fallback;
  const base = 'https://chalkline.invalid';
  try {
    const url = new URL(next, base);
    if (url.origin !== base) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

/** Sign in with a link sent by email. No passwords to remember. */
export default function SignIn({ next }) {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const redirectTo = () =>
    `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext(next))}`;

  const sendLink = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: err } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: redirectTo() },
    });
    setBusy(false);
    if (err) setError(err.message);
    else setSent(true);
  };

  if (!supabase) {
    return (
      <p className="text-stone-600">
        Accounts are not set up on this copy of Chalkline yet. You can still use boards and decks as
        a guest.
      </p>
    );
  }

  if (sent) {
    return (
      <div className="text-center" data-testid="link-sent">
        <Mail className="mx-auto text-indigo-500" size={36} />
        <h2 className="mt-3 text-xl font-semibold text-stone-900">Check your email</h2>
        <p className="mt-2 text-stone-600">
          We sent a sign-in link to <strong>{email}</strong>. Open it on this device.
        </p>
        <button
          type="button"
          onClick={() => setSent(false)}
          className="mt-5 text-sm font-medium text-indigo-600 hover:underline"
        >
          Use a different email
        </button>
      </div>
    );
  }

  return (
    <div>
      <form onSubmit={sendLink}>
        <label className="text-sm font-medium text-stone-700" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          data-testid="email-input"
          className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2.5 outline-none focus:border-indigo-500"
        />
        <button
          type="submit"
          disabled={busy || !email.trim()}
          className="mt-3 w-full rounded-xl bg-indigo-600 py-2.5 font-semibold text-white shadow-[0_4px_14px_-4px_rgba(79,70,229,0.6)] hover:bg-indigo-500 disabled:opacity-50"
        >
          {busy ? 'Sending…' : 'Email me a sign-in link'}
        </button>
      </form>
      {error && (
        <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
