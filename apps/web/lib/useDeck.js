'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import * as Y from 'yjs';
import { randomId } from '@chalkline/shared';
import { createProvider } from './syncApi';
import { useAuth } from './auth';

/**
 * A flashcard deck, shared by link and edited live, like a board.
 *
 * Each deck is a Yjs document in its own sync room (`deck-<id>`):
 * - `meta` holds the title and the look (`theme`, see lib/theme.js),
 * - `cards` maps card id to { id, front, back, frontImage?, backImage?, category?,
 *   createdAt }. The category is used by the Sorting game.
 *   Either side may be only a picture, so front or back can be empty text.
 * Who has studied what is personal, so it is not in here (see progress.js).
 *
 * @param {string} deckId
 */
export function useDeck(deckId) {
  const [deck, setDeck] = useState(null);
  const [title, setTitleState] = useState('');
  const [theme, setThemeState] = useState(null);
  const [cardMap, setCardMap] = useState({});
  const [synced, setSynced] = useState(false);
  const [denied, setDenied] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [readOnly, setReadOnly] = useState(false);
  const { status } = useAuth();
  const authReady = status !== 'loading';
  const signedInAs = status === 'signedIn' ? 'member' : 'guest';

  useEffect(() => {
    if (!authReady) return;
    const doc = new Y.Doc();
    const meta = doc.getMap('meta');
    const cards = doc.getMap('cards');
    const provider = createProvider(`deck-${deckId}`, doc, { onAccess: setReadOnly });

    const onMeta = () => {
      setTitleState(meta.get('title') || '');
      setThemeState(meta.get('theme') || null);
    };
    const onCards = () => setCardMap(cards.toJSON());
    const onSync = (isSynced) => setSynced(isSynced);
    meta.observe(onMeta);
    cards.observe(onCards);
    provider.on('sync', onSync);
    provider.on('closed', ({ code }) => {
      if (code === 4403) setDenied(true);
      if (code === 4400) setInvalid(true);
    });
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
      setReadOnly(false);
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

  /** Saves the deck's look (see lib/theme.js); null goes back to the default look. */
  const setTheme = useCallback(
    (t) => (t ? deck?.meta.set('theme', t) : deck?.meta.delete('theme')),
    [deck],
  );

  /**
   * Adds a card. `extra` may hold frontImage and backImage ({ src, alt }) and a category
   * (for the Sorting game).
   */
  const addCard = useCallback(
    (front, back, extra = {}) => {
      if (!deck) return null;
      const id = randomId(12);
      const card = { id, front, back, createdAt: Date.now() };
      if (extra.frontImage) card.frontImage = extra.frontImage;
      if (extra.backImage) card.backImage = extra.backImage;
      if (extra.category?.trim()) card.category = extra.category.trim().slice(0, 60);
      deck.cards.set(id, card);
      return id;
    },
    [deck],
  );

  /**
   * Adds many cards in one change (an import). Each is { front, back, category? }.
   * @returns {number} how many were added
   */
  const addCards = useCallback(
    (list) => {
      if (!deck || !list?.length) return 0;
      const start = Date.now();
      deck.doc.transact(() => {
        list.forEach((c, i) => {
          const id = randomId(12);
          // createdAt goes up by one each, so the cards keep the document's order.
          const card = { id, front: c.front, back: c.back, createdAt: start + i };
          if (c.category?.trim()) card.category = c.category.trim().slice(0, 60);
          deck.cards.set(id, card);
        });
      });
      return list.length;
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

  /** Fills the deck from a template in one change (see lib/templateSeed.js). */
  const fillFromTemplate = useCallback(
    ({ id: templateId, title: templateTitle, theme: templateTheme }, newCards) => {
      if (!deck) return;
      deck.doc.transact(() => {
        deck.meta.set('title', templateTitle.slice(0, 120));
        deck.meta.set('fromTemplate', templateId);
        if (templateTheme) deck.meta.set('theme', templateTheme);
        for (const c of newCards) deck.cards.set(c.id, c);
      });
    },
    [deck],
  );

  return {
    denied,
    invalid,
    readOnly,
    ready: !!deck && synced,
    title,
    theme,
    setTheme,
    cards,
    setTitle,
    addCard,
    addCards,
    updateCard,
    deleteCard,
    fillFromTemplate,
  };
}
