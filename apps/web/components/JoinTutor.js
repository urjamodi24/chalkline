'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { GraduationCap } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { acceptInvite, inviteName } from '@/lib/tutors';
import PageLoader from './Loader';

/** /join/<code>: a student accepts a tutor's invite link, once. */
export default function JoinTutor() {
  const { code } = useParams();
  const { status } = useAuth();
  const [tutor, setTutor] = useState(undefined); // undefined: loading, null: not valid
  const [state, setState] = useState('asking'); // asking | joining | joined
  const [error, setError] = useState(null);

  useEffect(() => {
    if (status === 'loading' || status === 'disabled') return;
    let cancelled = false;
    inviteName(String(code)).then((name) => !cancelled && setTutor(name ?? null));
    return () => {
      cancelled = true;
    };
  }, [code, status]);

  const join = async () => {
    setState('joining');
    setError(null);
    const err = await acceptInvite(String(code));
    if (err) {
      setError(err);
      setState('asking');
    } else setState('joined');
  };

  let body;
  if (status === 'disabled') {
    body = <p className="text-sm text-stone-600">Accounts are not switched on for this site.</p>;
  } else if (tutor === undefined) {
    body = <PageLoader label="Loading…" className="py-6" />;
  } else if (tutor === null) {
    body = (
      <p className="text-sm text-stone-600" data-testid="join-invalid">
        This invite link is not valid any more. Ask your tutor for a new one.
      </p>
    );
  } else if (state === 'joined') {
    body = (
      <>
        <p className="text-sm text-stone-700" data-testid="join-done">
          <b>{tutor}</b> is now your tutor. When you write a journal entry, choose{' '}
          <i>{tutor} (your tutor)</i> under “Who can read it?” to share it with them.
        </p>
        <Link
          href="/dashboard"
          className="mt-5 inline-flex h-11 items-center rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Go to your progress
        </Link>
      </>
    );
  } else {
    body = (
      <>
        <p className="text-sm text-stone-700">
          <b data-testid="join-tutor-name">{tutor}</b> invited you to be their student on Chalkline.
          They will be able to read the journal entries you choose to share with them, and nothing
          else.
        </p>
        {status === 'signedIn' ? (
          <button
            type="button"
            onClick={join}
            disabled={state === 'joining'}
            data-testid="join-accept"
            className="mt-5 h-11 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {state === 'joining' ? 'Adding…' : `Add ${tutor} as my tutor`}
          </button>
        ) : (
          <Link
            href={`/login?next=${encodeURIComponent(`/join/${code}`)}`}
            data-testid="join-sign-in"
            className="mt-5 inline-flex h-11 items-center rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Sign in to accept
          </Link>
        )}
        {error && (
          <p role="alert" className="mt-3 text-sm text-red-600">
            {error}
          </p>
        )}
      </>
    );
  }

  return (
    <main className="mx-auto mt-10 w-full max-w-md px-6">
      <div className="rounded-3xl border border-stone-200 bg-white p-7 shadow-[0_12px_40px_-12px_rgba(28,25,23,0.2)]">
        <h1 className="mb-3 flex items-center gap-2 text-2xl font-semibold tracking-tight text-stone-900">
          <GraduationCap size={24} className="text-indigo-600" /> Join your tutor
        </h1>
        {body}
      </div>
    </main>
  );
}
