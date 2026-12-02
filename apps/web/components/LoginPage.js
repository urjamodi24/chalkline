'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import SignIn, { safeNext } from './SignIn';

export default function LoginPage() {
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === 'signedIn') router.replace(next);
  }, [status, next, router]);

  return (
    <main className="mx-auto mt-10 w-full max-w-sm px-6">
      <div className="rounded-3xl border border-stone-200 bg-white p-7 shadow-[0_12px_40px_-12px_rgba(28,25,23,0.2)]">
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900">Sign in</h1>
        <p className="mb-6 mt-1 text-sm text-stone-500">
          Save your boards and decks, and keep your study progress on every device.
        </p>
        <SignIn next={next} />
      </div>
      <p className="mt-4 text-center text-xs text-stone-500">
        Students can still join a shared link without an account.
      </p>
    </main>
  );
}
