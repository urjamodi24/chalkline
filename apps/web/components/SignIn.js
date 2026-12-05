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

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z"
      />
      <path
        fill="#34A853"
        d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.8 0-5.2-1.9-6.1-4.5H2.2v2.8A11 11 0 0 0 12 23z"
      />
      <path fill="#FBBC05" d="M5.9 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.2a11 11 0 0 0 0 9.9z" />
      <path
        fill="#EA4335"
        d="M12 5.4c1.6 0 3 .6 4.1 1.6l3.1-3.1A11 11 0 0 0 2.2 7.1l3.7 2.8C6.8 7.3 9.2 5.4 12 5.4z"
      />
    </svg>
  );
}

/** Email magic link or Google. No passwords to remember. */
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

  const google = async () => {
    setError('');
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: redirectTo() },
    });
    if (err) {
      setError(
        /provider is not enabled/i.test(err.message)
          ? 'Google sign-in is not switched on yet. Use the email link for now.'
          : err.message,
      );
    }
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
      <button
        type="button"
        onClick={google}
        className="flex w-full items-center justify-center gap-3 rounded-xl border border-stone-300 bg-white py-2.5 font-medium text-stone-800 shadow-sm hover:bg-stone-50"
      >
        <GoogleMark /> Continue with Google
      </button>
      <div className="my-5 flex items-center gap-3 text-xs text-stone-400">
        <span className="h-px flex-1 bg-stone-200" /> or{' '}
        <span className="h-px flex-1 bg-stone-200" />
      </div>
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
