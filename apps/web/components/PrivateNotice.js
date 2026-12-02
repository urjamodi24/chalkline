'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Lock } from 'lucide-react';
import { useAuth } from '@/lib/auth';

/** Shown when a board or deck is private and this person may not open it. */
export default function PrivateNotice({ what = 'board' }) {
  const { status } = useAuth();
  const pathname = usePathname();
  return (
    <main className="grid min-h-dvh place-items-center px-6" data-testid="private-notice">
      <div className="max-w-sm text-center">
        <Lock className="mx-auto text-stone-400" size={36} />
        <h1 className="mt-4 text-xl font-semibold text-stone-900">This {what} is private</h1>
        <p className="mt-2 text-stone-600">
          {status === 'signedIn'
            ? `Your account does not have access. Ask the owner to make the ${what} open to anyone with the link.`
            : `Sign in with an account that has access to open this ${what}.`}
        </p>
        <div className="mt-6 flex justify-center gap-2">
          {status !== 'signedIn' && (
            <Link
              href={`/login?next=${encodeURIComponent(pathname)}`}
              className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-500"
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
