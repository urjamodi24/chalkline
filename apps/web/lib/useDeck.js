'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { randomId } from '@chalkline/shared';
import { SYNC_URL } from './useRoom';
import { accessToken, useAuth } from './auth';

/**
 * A flashcard deck, shared by link and edited live, like a board.
 *
 * Each deck is a Yjs document in its own sync room (`deck-<id>`):
 * - `meta` holds the title,
 * - `cards` maps card id to { id, front, back, createdAt }.
 * Who has studied what is personal, so it is not in here (see progress.js).
 *
 * @param {string} deckId
 */
export function useDeck(deckId) {
  const [deck, setDeck] = useState(null);
  const [title, setTitleState] = useState('');
  const [cardMap, setCardMap] = useState({});
  const [synced, setSynced] = useState(false);
  const [denied, setDenied] = useState(false);
  const { status } = useAuth();
  const authReady = status !== 'loading';
  const signedInAs = status === 'signedIn' ? 'member' : 'guest';

  useEffect(() => {
    if (!authReady) return;
    const doc = new Y.Doc();
    const meta = doc.getMap('meta');
    const cards = doc.getMap('cards');
    const provider = new WebsocketProvider(SYNC_URL, `deck-${deckId}`, doc, {
      // Read on every (re)connect, so a refreshed sign-in token is always the one sent.
      params: {
        get token() {
          return accessToken() || '';
        },
      },
    });

    const onMeta = () => setTitleState(meta.get('title') || '');
    const onCards = () => setCardMap(cards.toJSON());
    const onSync = (isSynced) => setSynced(isSynced);
    meta.observe(onMeta);
    cards.observe(onCards);
    provider.on('sync', onSync);
    provider.on('closed', ({ code }) => code === 4403 && setDenied(true));
    onMeta();
    onCards();
    // The deck is created by this effect, so this is where render learns about it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDeck({ doc, meta, cards });

    return () => {
      provider.destroy();
      doc.destroy();
      setDeck(null);
      setSynced(false);
    };
  }, [deckId, authReady, signedInAs]);

  const cards = useMemo(
    () =>
      Object.values(cardMap)
        .filter((c) => c && typeof c.front === 'string' && typeof c.back === 'string')
        .sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1)),
    [cardMap],
  );

  const setTitle = useCallback((t) => deck?.meta.set('title', t.slice(0, 120)), [deck]);

  const addCard = useCallback(
    (front, back) => {
      if (!deck) return null;
      const id = randomId(12);
      deck.cards.set(id, { id, front, back, createdAt: Date.now() });
      return id;
    },
    [deck],
  );

  const updateCard = useCallback(
    (id, fields) => {
      const current = deck?.cards.get(id);
      if (current) deck.cards.set(id, { ...current, ...fields });
    },
    [deck],
  );

  const deleteCard = useCallback((id) => deck?.cards.delete(id), [deck]);

  return {
    denied,
    ready: !!deck && synced,
    title,
    cards,
    setTitle,
    addCard,
    updateCard,
    deleteCard,
  };
}
