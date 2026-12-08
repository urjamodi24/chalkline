'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * "Load more" lists (issue #9). A page is fetched by offset; the list grows as more pages
 * come in, and starts again whenever `fetchPage` changes (a new person or search).
 */

export const PAGE_SIZE = 20;

/**
 * @typedef {{ items: any[], more: boolean, total?: number | null, error?: string | null }} Page
 */

/** A page of a list that is already in memory (guests' lists, kept in this browser). */
export function pageOf(list, offset, size = PAGE_SIZE) {
  return {
    items: list.slice(offset, offset + size),
    more: list.length > offset + size,
    total: list.length,
  };
}

/**
 * @param {((offset: number) => Promise<Page>) | null} fetchPage  null: nothing to load yet
 * @returns {{ items: any[] | null, more: boolean, total: number | null, loading: boolean,
 *   error: string | null, loadMore: () => void, reload: () => void,
 *   setItems: (fn: (items: any[]) => any[]) => void }}
 */
export function usePaged(fetchPage) {
  const [state, setState] = useState({
    items: null,
    more: false,
    total: null,
    loading: false,
    error: null,
  });
  const generation = useRef(0);
  const offset = useRef(0);

  const load = useCallback(
    async (reset) => {
      if (!fetchPage) {
        generation.current++;
        setState({ items: null, more: false, total: null, loading: false, error: null });
        return;
      }
      const gen = reset ? ++generation.current : generation.current;
      const from = reset ? 0 : offset.current;
      setState((s) => ({ ...s, loading: true, ...(reset ? { error: null } : {}) }));
      let page;
      try {
        page = await fetchPage(from);
      } catch (err) {
        page = { items: [], more: false, error: err?.message || 'Could not load the list.' };
      }
      if (gen !== generation.current) return; // a newer list was asked for meanwhile
      offset.current = from + page.items.length;
      setState((s) => {
        const before = reset ? [] : s.items || [];
        // Skip anything already shown, in case the list shifted between pages.
        const seen = new Set(before.map((i) => i.id));
        return {
          items: [...before, ...page.items.filter((i) => i.id === undefined || !seen.has(i.id))],
          more: page.more,
          total: page.total ?? null,
          loading: false,
          error: page.error ?? null,
        };
      });
    },
    [fetchPage],
  );

  useEffect(() => {
    // Loading is the external system this effect syncs with.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(true);
  }, [load]);

  const loadMore = useCallback(() => load(false), [load]);
  const reload = useCallback(() => load(true), [load]);
  const setItems = useCallback(
    (fn) => setState((s) => ({ ...s, items: s.items && fn(s.items) })),
    [],
  );
  return { ...state, loadMore, reload, setItems };
}
