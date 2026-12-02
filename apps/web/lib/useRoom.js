'use client';

import { useEffect, useState } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { isValidEvent } from '@chalkline/shared';
import { accessToken } from './auth';

/** Marks changes made by this browser, so undo only touches our own strokes. */
export const LOCAL_ORIGIN = 'chalkline-local';

export const SYNC_URL = process.env.NEXT_PUBLIC_SYNC_URL || 'ws://localhost:1234';

/** Validation results per event object, so each event is checked only once. */
const checked = new WeakMap();
function valid(e) {
  if (!checked.has(e)) checked.set(e, isValidEvent(e));
  return checked.get(e);
}

/**
 * Connects to a board's room and keeps its event list and presence up to date.
 *
 * The board is one Yjs document holding a single shared array, `events`.
 * Drawing appends to it; the Yjs UndoManager removes our own last event on undo.
 *
 * @param {string} roomId
 * @param {{ id: string, name: string, color: string } | null} user  null until the guest picks a name
 */
export function useRoom(roomId, user) {
  const [room, setRoom] = useState(null);
  const [events, setEvents] = useState([]);
  const [status, setStatus] = useState('connecting');
  const [synced, setSynced] = useState(false);
  const [peers, setPeers] = useState([]);
  const [undoState, setUndoState] = useState({ canUndo: false, canRedo: false });

  useEffect(() => {
    if (!user) return;
    const doc = new Y.Doc();
    const yEvents = doc.getArray('events');
    const provider = new WebsocketProvider(SYNC_URL, roomId, doc, {
      // Read on every (re)connect, so a refreshed sign-in token is always the one sent.
      params: {
        get token() {
          return accessToken() || '';
        },
      },
    });
    const undoManager = new Y.UndoManager(yEvents, {
      trackedOrigins: new Set([LOCAL_ORIGIN]),
      captureTimeout: 0, // every stroke is its own undo step
    });

    const onEvents = () => setEvents(yEvents.toArray().filter(valid));
    const onStatus = ({ status }) => setStatus(status);
    const onSync = (isSynced) => setSynced(isSynced);
    const onAwareness = () => {
      const list = [];
      provider.awareness.getStates().forEach((state, clientId) => {
        if (clientId !== doc.clientID && state.user) list.push({ clientId, ...state });
      });
      setPeers(list);
    };
    const onStack = () =>
      setUndoState({
        canUndo: undoManager.undoStack.length > 0,
        canRedo: undoManager.redoStack.length > 0,
      });

    yEvents.observe(onEvents);
    provider.on('status', onStatus);
    provider.on('sync', onSync);
    // The server closes with 4403 when this board is private and we may not open it.
    const onClosed = ({ code }) => code === 4403 && setStatus('denied');
    provider.on('closed', onClosed);
    provider.awareness.on('change', onAwareness);
    undoManager.on('stack-item-added', onStack);
    undoManager.on('stack-item-popped', onStack);
    undoManager.on('stack-cleared', onStack);

    provider.awareness.setLocalStateField('user', user);
    onEvents();
    // The room is created by this effect, so this is where render learns about it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRoom({ doc, yEvents, provider, undoManager });

    return () => {
      yEvents.unobserve(onEvents);
      undoManager.destroy();
      provider.destroy();
      doc.destroy();
      setRoom(null);
      setSynced(false);
    };
  }, [roomId, user]);

  return { room, events, status, synced, peers, ...undoState };
}

/**
 * Adds one event to the board as an undoable change made by this browser.
 * @param {{ doc: Y.Doc, yEvents: Y.Array<any> }} room
 * @param {import('@chalkline/shared').BoardEvent} event
 */
export function addEvent(room, event) {
  room.doc.transact(() => room.yEvents.push([event]), LOCAL_ORIGIN);
}

/**
 * Adds several events as one change, so a single undo removes them all.
 * @param {{ doc: Y.Doc, yEvents: Y.Array<any> }} room
 * @param {import('@chalkline/shared').BoardEvent[]} events
 */
export function addEvents(room, events) {
  room.doc.transact(() => room.yEvents.push(events), LOCAL_ORIGIN);
}
