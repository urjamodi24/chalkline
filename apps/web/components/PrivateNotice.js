'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Link2Off, Lock } from 'lucide-react';
import { useAuth } from '@/lib/auth';

/**
 * Shown when this person may not open a board, deck or quiz.
 * - reason 'private': the owner made it private.
 * - reason 'owner': only the person who made the quiz (or its owner) can edit or run it.
 * - reason 'invalid': the link is not a Chalkline link at all.
 */
export default function PrivateNotice({ what = 'board', reason = 'private', quizId }) {
  const { status } = useAuth();
  const pathname = usePathname();

  if (reason === 'invalid') {
    return (
      <main className="grid min-h-dvh place-items-center px-6" data-testid="invalid-link">
        <div className="max-w-sm text-center">
          <Link2Off className="mx-auto text-stone-400" size={36} />
          <h1 className="mt-4 text-xl font-semibold text-stone-900">This link does not work</h1>
          <p className="mt-2 text-stone-600">
            Check that the whole {what} link was copied, or ask for it again.
          </p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-xl border border-stone-300 bg-white px-4 py-2 font-medium text-stone-700 hover:bg-stone-50"
          >
            Home
          </Link>
        </div>
      </main>
    );
  }

  const ownerOnly = reason === 'owner';
  return (
    <main className="grid min-h-dvh place-items-center px-6" data-testid="private-notice">
      <div className="max-w-sm text-center">
        <Lock className="mx-auto text-stone-400" size={36} />
        <h1 className="mt-4 text-xl font-semibold text-stone-900">
          {ownerOnly ? 'Only the quiz owner can do this' : `This ${what} is private`}
        </h1>
        <p className="mt-2 text-stone-600">
          {ownerOnly
            ? status === 'signedIn'
              ? 'Only the person who made this quiz can edit it or run it live. If you made it, open it in the browser you made it in, or sign in with the account it is saved to.'
              : 'Only the person who made this quiz can edit it or run it live. If you saved it to your account, sign in.'
            : status === 'signedIn'
              ? `Your account does not have access. Ask the owner to make the ${what} open to anyone with the link.`
              : `Sign in with an account that has access to open this ${what}.`}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {ownerOnly && quizId && (
            <Link
              href={`/q/${quizId}/take`}
              className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-500"
            >
              Answer the quiz
            </Link>
          )}
          {status !== 'signedIn' && (
            <Link
              href={`/login?next=${encodeURIComponent(pathname)}`}
              className={
                ownerOnly && quizId
                  ? 'rounded-xl border border-stone-300 bg-white px-4 py-2 font-medium text-stone-700 hover:bg-stone-50'
                  : 'rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-500'
              }
            >
              Sign in
            </Link>
          )}
          <Link
            href="/"
            className="rounded-xl border border-stone-300 bg-white px-4 py-2 font-medium text-stone-700 hover:bg-stone-50"
          >
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}
