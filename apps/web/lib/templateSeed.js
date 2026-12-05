'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { randomId } from '@chalkline/shared';
import { useAuth } from './auth';
import { createRoom } from './rooms';
import { getTemplate } from './gallery';

/**
 * "Duplicate & Edit": copying a template into a new quiz, deck or board of your own.
 *
 * The new room is created the same way as with the "New" buttons, then this browser
 * remembers (for this tab only) which template to fill it with. The editor fills it once it
 * has synced and found it empty, so the content goes through the normal sync connection and
 * is saved like anything typed by hand.
 */

const key = (roomId) => `chalkline:template:${roomId}`;
const PATHS = { quiz: '/q', deck: '/d', board: '/b' };

/**
 * The template waiting to be copied into this room, if any. Forgets it, so it is used once.
 * @param {string} roomId
 * @param {'quiz' | 'deck' | 'board'} kind
 */
export function takeSeed(roomId, kind) {
  let id = null;
  try {
    id = sessionStorage.getItem(key(roomId));
    if (id) sessionStorage.removeItem(key(roomId));
  } catch {
    return null;
  }
  const t = id ? getTemplate(id) : null;
  return t && t.kind === kind ? t : null;
}

/** A template's questions with fresh ids and their order, ready for a quiz document. */
export function templateQuestions(t) {
  return t.content.questions.map((q, i) => ({ ...q, id: randomId(10), order: i + 1 }));
}

/** A template's cards with fresh ids, in the template's order. */
export function templateCards(t) {
  const now = Date.now();
  return t.content.cards.map((c, i) => ({
    id: randomId(12),
    front: c.front,
    back: c.back,
    ...(c.category && { category: c.category }),
    ...(c.frontImage && { frontImage: c.frontImage }),
    ...(c.backImage && { backImage: c.backImage }),
    createdAt: now + i,
  }));
}

/** Returns { start, busy, error }: start() makes the copy and opens it in the editor. */
export function useDuplicateTemplate(template) {
  const router = useRouter();
  const { status } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const start = async () => {
    setBusy(true);
    setError(null);
    const id = randomId(10);
    if (status === 'signedIn') {
      const { error: err } = await createRoom(template.kind, id, template.title);
      // Boards still open unsaved and offer "Save to my boards", as with the New button.
      if (err && template.kind !== 'board') {
        setBusy(false);
        setError(`Could not save the copy to your account: ${err.message}`);
        return;
      }
    }
    try {
      sessionStorage.setItem(key(id), template.id);
    } catch {
      setBusy(false);
      setError('This browser blocked storage, so the template could not be copied.');
      return;
    }
    router.push(`${PATHS[template.kind]}/${id}`);
  };

  return { start, busy: busy || status === 'loading', error };
}
