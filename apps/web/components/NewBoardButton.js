'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { randomId } from '@chalkline/shared';
import { useAuth } from '@/lib/auth';
import { createRoom } from '@/lib/rooms';

/**
 * Creates a new room id and opens its board. Signed-in people get the board saved
 * to their account first; guests get a board that exists as soon as someone joins it.
 */
const SIZES = {
  sm: 'h-10 px-4 text-14',
  md: 'h-12 px-6 text-16',
};

export default function NewBoardButton({ label = 'New board', size = 'md', testId = 'new-board' }) {
  const router = useRouter();
  const { status } = useAuth();
  const [busy, setBusy] = useState(false);

  const start = async () => {
    const id = randomId(10);
    if (status === 'signedIn') {
      setBusy(true);
      // If saving fails the board still opens, unsaved, and shows "Save to my boards",
      // which reports the problem when tried again.
      const { error } = await createRoom('board', id);
      if (error) console.warn('Could not save the new board', error.message);
    }
    router.push(`/b/${id}`);
  };

  return (
    <button
      type="button"
      onClick={start}
      disabled={busy}
      data-testid={testId}
      className={`inline-flex items-center justify-center gap-2 rounded-control bg-primary font-semibold text-white shadow-primary transition duration-200 ease-out-soft hover:-translate-y-px hover:bg-primary-hover active:translate-y-0 disabled:opacity-60 ${SIZES[size]}`}
    >
      {busy ? 'Opening…' : label}
    </button>
  );
}
