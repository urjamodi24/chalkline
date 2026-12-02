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
export default function NewBoardButton() {
  const router = useRouter();
  const { status } = useAuth();
  const [busy, setBusy] = useState(false);

  const start = async () => {
    const id = randomId(10);
    if (status === 'signedIn') {
      setBusy(true);
      await createRoom('board', id);
    }
    router.push(`/b/${id}`);
  };

  return (
    <button
      type="button"
      onClick={start}
      disabled={busy}
      data-testid="new-board"
      className="rounded-xl bg-stone-900 px-5 py-3 font-medium text-white shadow-sm hover:bg-stone-700 disabled:opacity-60"
    >
      New board
    </button>
  );
}
