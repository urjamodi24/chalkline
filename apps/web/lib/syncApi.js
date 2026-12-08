'use client';

import { WebsocketProvider } from 'y-websocket';
import * as decoding from 'lib0/decoding';
import { accessToken } from './auth';

/** Where the sync server is: WebSockets for rooms and live quizzes, HTTP for the quiz API. */
export const SYNC_URL = process.env.NEXT_PUBLIC_SYNC_URL || 'ws://localhost:1234';
export const SYNC_HTTP = SYNC_URL.replace(/^ws/, 'http');

/** Room ids allowed in URLs (the sync server refuses anything else). */
export const isValidRoomId = (id) => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,59}$/.test(id);

const KEYS = 'chalkline:room-keys';

function randomKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/**
 * This browser's secret key for a room ("deck-<id>", "quiz-<id>" or a board id).
 * The first browser to open a room becomes its creator: it may edit and host a quiz,
 * and save the room to an account. Made the first time it is needed and kept here.
 */
export function roomKey(name) {
  let keys = {};
  try {
    keys = JSON.parse(localStorage.getItem(KEYS) || '{}');
  } catch {
    keys = {};
  }
  if (!keys[name]) {
    keys[name] = randomKey();
    localStorage.setItem(KEYS, JSON.stringify(keys));
  }
  return keys[name];
}

/** Whether this browser has a key for the room, that is, has opened it before. */
export function hasRoomKey(name) {
  try {
    return Boolean(JSON.parse(localStorage.getItem(KEYS) || '{}')[name]);
  } catch {
    return false;
  }
}

/** Sign-in token and room key, sent as WebSocket subprotocols so they stay out of the URL. */
export function protocolsFor(name) {
  const token = accessToken();
  return ['chalkline', ...(token ? [`t.${token}`] : []), `k.${roomKey(name)}`];
}

/** The sync server's own message saying whether this browser may change the room. */
const MESSAGE_ACCESS = 10;

/**
 * A y-websocket provider for a room. Credentials are read again on every reconnect, so a
 * refreshed sign-in token is always the one sent. `onAccess(readOnly)` hears from the
 * server whether this browser may change the room.
 * @param {string} name
 * @param {import('yjs').Doc} doc
 * @param {{ onAccess?: (readOnly: boolean) => void }} [opts]
 */
export function createProvider(name, doc, { onAccess } = {}) {
  const provider = new WebsocketProvider(SYNC_URL, name, doc, { connect: false });
  Object.defineProperty(provider, 'protocols', { get: () => protocolsFor(name) });
  provider.messageHandlers[MESSAGE_ACCESS] = (_encoder, decoder) => {
    onAccess?.(decoding.readVarUint(decoder) === 1);
  };
  provider.connect();
  return provider;
}

async function request(path, { method = 'GET', body, key } = {}) {
  const token = accessToken();
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (key) headers['X-Chalkline-Key'] = key;
  if (body) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(`${SYNC_HTTP}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    return { data: null, error: 'Could not reach the Chalkline server. Check your connection.' };
  }
  const data = await res.json().catch(() => null);
  if (!res.ok)
    return { data, error: data?.error || `Server error (${res.status})`, status: res.status };
  return { data, error: null, status: res.status };
}

/**
 * Saves a board, deck or quiz to the signed-in person's account. Only the browser that
 * started the room can do this, so nobody can take over someone else's board.
 * @param {'board' | 'deck' | 'quiz'} kind
 * @param {string} id
 * @param {string} [title]
 * @returns {Promise<string | null>} an error message, or null
 */
export async function claimRoom(kind, id, title = '') {
  const name = kind === 'board' ? id : `${kind}-${id}`;
  const { error } = await request('/api/claim', {
    method: 'POST',
    body: { kind, id, title },
    key: roomKey(name),
  });
  return error;
}

/**
 * Like claimRoom, with the server's answer code: 200 saved (or already yours), 409 saved by
 * someone else, 403 started in another browser, 429 too many requests, 0 unreachable.
 * Does not make a room key for a room this browser has never opened.
 * @returns {Promise<{ status: number, error: string | null }>}
 */
export async function claimRoomStatus(kind, id, title = '') {
  const name = kind === 'board' ? id : `${kind}-${id}`;
  if (!hasRoomKey(name)) return { status: 403, error: 'Not started in this browser.' };
  const { error, status } = await request('/api/claim', {
    method: 'POST',
    body: { kind, id, title },
    key: roomKey(name),
  });
  return { status: status ?? 0, error };
}

/** A quiz's questions without the answers, plus your earlier homework result, if any. */
export function fetchQuiz(quizId) {
  return request(`/api/quiz/${quizId}`);
}

/**
 * Hands in homework. The server marks it and saves the result for signed-in students, and
 * for guests who give their name (`guest`: { id, name }).
 */
export function submitQuiz(quizId, responses, guest = null) {
  return request(`/api/quiz/${quizId}/submit`, {
    method: 'POST',
    body: guest ? { responses, guest } : { responses },
  });
}

/** Every student's attempt, marked, for whoever made the quiz (its owner or this browser). */
export function fetchQuizResults(quizId) {
  return request(`/api/quiz/${quizId}/results`, { key: roomKey(`quiz-${quizId}`) });
}
