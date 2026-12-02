'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { safeNext } from './SignIn';

/**
 * Where the email link and Google send people back to. The Supabase client
 * finishes the sign-in from the URL by itself; this page waits for it, then moves on.
 */
export default function AuthCallback() {
  const params = useSearchParams();
  const router = useRouter();
  const { status } = useAuth();
  const [slow, setSlow] = useState(false);
  const problem = params.get('error_description');

  useEffect(() => {
    if (status === 'signedIn') router.replace(safeNext(params.get('next')));
  }, [status, params, router]);

  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(t);
  }, []);

  return (
    <main className="mx-auto mt-24 max-w-sm px-6 text-center">
      {problem || (slow && status === 'signedOut') ? (
        <>
          <h1 className="text-xl font-semibold text-stone-900">That sign-in link did not work</h1>
          <p className="mt-2 text-stone-600">
            {problem || 'It may have expired or been opened in a different browser.'}
          </p>
          <Link
            href="/login"
            className="mt-5 inline-block font-medium text-indigo-600 hover:underline"
          >
            Get a new link
          </Link>
        </>
      ) : (
        <p className="text-stone-600">Signing you in…</p>
      )}
    </main>
  );
}
