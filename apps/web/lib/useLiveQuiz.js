'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { SYNC_URL, protocolsFor } from './syncApi';

/**
 * A live quiz, run by the sync server at ws://…/live/<quiz id>.
 *
 * The server keeps the quiz's state (which question is showing, everyone's answers), so a
 * refresh or a dropped connection loses nothing, and it does the marking. Only the quiz's
 * owner or creator can host; students only ever see questions without answers.
 * See apps/sync/src/live.js for the messages.
 *
 * @param {string} quizId
 * @param {'host' | 'student'} role
 * @param {{ id: string, name: string, color: string } | null} me  students only; null until named
 * @returns {{ connected: boolean, denied: boolean, state: any, error: string | null,
 *             send: (msg: object) => void }}
 */
export function useLiveQuiz(quizId, role, me) {
  const [connected, setConnected] = useState(false);
  const [denied, setDenied] = useState(false);
  const [state, setState] = useState(null);
  // The quiz's look arrives in its own message, not with every state update.
  const [theme, setTheme] = useState(null);
  const [error, setError] = useState(null);
  const wsRef = useRef(null);
  const ready = role === 'host' || Boolean(me);
  const meId = me?.id;
  const meName = me?.name;
  const meColor = me?.color;

  useEffect(() => {
    if (!ready) return;
    let stopped = false;
    let retry = 0;
    let timer = null;

    const open = () => {
      const ws = new WebSocket(`${SYNC_URL}/live/${quizId}`, protocolsFor(`quiz-${quizId}`));
      wsRef.current = ws;
      ws.onopen = () => {
        retry = 0;
        setConnected(true);
        setError(null);
        ws.send(
          JSON.stringify(
            role === 'host'
              ? { type: 'hello', role }
              : { type: 'hello', role, guestId: meId, name: meName, color: meColor },
          ),
        );
      };
      ws.onmessage = (e) => {
        let msg;
        try {
          msg = JSON.parse(e.data);
        } catch {
          return;
        }
        if (msg.type === 'state') setState(msg);
        else if (msg.type === 'theme') setTheme(msg.theme || null);
        else if (msg.type === 'error') setError(msg.message);
      };
      ws.onclose = (e) => {
        setConnected(false);
        if (wsRef.current === ws) wsRef.current = null;
        if (stopped) return;
        if (e.code === 4403) {
          setDenied(true);
          return;
        }
        if (e.code >= 4400 && e.code < 4500) {
          setError(e.reason || 'This live quiz link does not work.');
          return;
        }
        // Try again, waiting a little longer each time (up to 10 seconds).
        retry += 1;
        timer = setTimeout(open, Math.min(10_000, 500 * 2 ** retry));
      };
    };
    open();

    return () => {
      stopped = true;
      clearTimeout(timer);
      wsRef.current?.close();
      wsRef.current = null;
      setConnected(false);
    };
  }, [quizId, role, ready, meId, meName, meColor]);

  const send = useCallback((msg) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  }, []);

  return { connected, denied, state, theme, error, send };
}
