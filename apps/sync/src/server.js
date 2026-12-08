/**
 * Chalkline sync server.
 *
 * Each board, deck and quiz is a Yjs document. Browsers connect over a WebSocket at
 * ws://host/<room> and speak the standard y-websocket protocol:
 *   - sync messages carry document updates (the strokes),
 *   - awareness messages carry who is here and where their cursor is.
 * The server keeps one document per room in memory, forwards updates to everyone
 * else in the room, and saves each document so a board survives restarts:
 * to Supabase when SUPABASE_URL and SUPABASE_SECRET_KEY are set, otherwise to disk.
 *
 * It also runs live quizzes (ws://host/live/<quiz id>, see live.js) and a small HTTP API:
 *   GET  /api/quiz/<id>          a quiz's questions without the answers
 *   POST /api/quiz/<id>/submit   marks homework; saves it for signed-in students and named guests
 *   GET  /api/quiz/<id>/results  every attempt, marked, for whoever made the quiz
 *   POST /api/claim              saves a room to the signed-in person's account
 *   GET  /api/emails/off         the unsubscribe link in tutors' emails (POST turns them off)
 *
 * Who may open or change what is decided in access.js; credentials are in keys.js.
 */
import http from 'node:http';
import { WebSocketServer } from 'ws';
import * as Y from 'yjs';
import * as syncProtocol from 'y-protocols/sync';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';
import { createFileStore } from './store.js';
import {
  adminClient,
  createSupabaseStore,
  findRoom,
  guestResultsSupported,
  homeworkResult,
  profileNames,
  quizResults,
  insertResult,
  insertRoom,
  membersOf,
  userFromToken,
} from './supabase.js';
import { decideAccess, roomIdFor, roomKind } from './access.js';
import {
  PROTOCOL,
  clientIp,
  credentialsFromHeaders,
  credentialsFromProtocols,
  hashKey,
  keyMatches,
} from './keys.js';
import {
  cleanResponses,
  gradeQuiz,
  publicQuestion,
  readQuiz,
  resultsView,
  rightAnswer,
} from './grading.js';
import { createLiveHub } from './live.js';
import {
  DIGEST_EVERY_MS,
  checkUnsubscribeToken,
  createMailer,
  emailSettings,
  sendJournalDigests,
  turnOffJournalEmails,
  unsubscribePage,
} from './emails.js';

const MESSAGE_SYNC = 0;
const MESSAGE_AWARENESS = 1;
/** Chalkline's own message: tells the browser whether it may change the room (1 = view only). */
const MESSAGE_ACCESS = 10;

function accessMessage(readOnly) {
  const encoder = encoding.createEncoder();
  encoding.writeVarUint(encoder, MESSAGE_ACCESS);
  encoding.writeVarUint(encoder, readOnly ? 1 : 0);
  return encoding.toUint8Array(encoder);
}

const PORT = Number(process.env.PORT || 1234);
const MAX_MESSAGE = 2 * 1024 * 1024; // bytes per WebSocket message
const MAX_BODY = 256 * 1024; // bytes per HTTP request body
const MAX_CONNS_PER_IP = 50;
const MAX_REQUESTS_PER_MINUTE = 120;
const RECHECK_MS = 30_000; // how often open connections are checked against sharing changes

const db = adminClient();
const store = db
  ? createSupabaseStore(db)
  : createFileStore(process.env.DATA_DIR || new URL('../data', import.meta.url));
console.log(db ? 'Saving rooms to Supabase' : 'Saving rooms to disk (Supabase not configured)');

process.on('unhandledRejection', (err) => console.error('unhandled rejection', err));

/** Room names come from the URL, so keep them to a safe set of characters. */
export function roomNameFromUrl(url = '/') {
  let name;
  try {
    name = decodeURIComponent(url.split('?')[0].replace(/^\/+/, ''));
  } catch {
    return null;
  }
  return /^[a-zA-Z0-9_-]{1,64}$/.test(name) ? name : null;
}

const validId = (id) => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,59}$/.test(id);

// ---------- Rooms ----------

/**
 * @typedef {object} Room
 * @property {string} name
 * @property {Y.Doc} doc
 * @property {awarenessProtocol.Awareness} awareness
 * @property {Map<import('ws').WebSocket, Set<number>>} conns  socket -> awareness client ids it controls
 * @property {Promise<void>} ready
 */

/** @type {Map<string, Room>} */
const rooms = new Map();
/** What each socket may do: { userId, isCreator, readOnly }. */
const connInfo = new WeakMap();

/** @param {string} name */
function getRoom(name) {
  let room = rooms.get(name);
  if (room) return room;

  const doc = new Y.Doc();
  const awareness = new awarenessProtocol.Awareness(doc);
  awareness.setLocalState(null); // the server itself is not a participant
  room = { name, doc, awareness, conns: new Map(), ready: Promise.resolve() };
  rooms.set(name, room);

  // Load the saved board before anyone syncs.
  room.ready = store.load(name).then((saved) => {
    if (saved) Y.applyUpdate(doc, saved, 'store');
  });
  // If loading fails, forget this room so the next visitor tries again, and never
  // save the empty document over the real one.
  const failed = room;
  room.ready.catch((err) => {
    console.error(`[${name}] could not load`, err.message);
    if (rooms.get(name) === failed) rooms.delete(name);
    for (const conn of failed.conns.keys()) conn.close(1011, 'could not load');
    failed.conns.clear();
    failed.doc.destroy();
  });

  // Forward every document change to everyone in the room, and save it.
  doc.on('update', (update, origin) => {
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MESSAGE_SYNC);
    syncProtocol.writeUpdate(encoder, update);
    broadcast(room, encoding.toUint8Array(encoder));
    if (origin !== 'store') store.scheduleSave(name, () => Y.encodeStateAsUpdate(doc));
  });

  // Forward cursor and presence changes, and remember which socket owns which client id.
  awareness.on('update', ({ added, updated, removed }, origin) => {
    const changed = [...added, ...updated, ...removed];
    const owned = room.conns.get(origin);
    if (owned) {
      added.forEach((id) => owned.add(id));
      removed.forEach((id) => owned.delete(id));
    }
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MESSAGE_AWARENESS);
    encoding.writeVarUint8Array(
      encoder,
      awarenessProtocol.encodeAwarenessUpdate(awareness, changed),
    );
    broadcast(room, encoding.toUint8Array(encoder));
  });

  return room;
}

/** A room's document: the open one, or a copy loaded from the store. */
async function loadDoc(name) {
  const open = rooms.get(name);
  if (open) {
    await open.ready;
    return open.doc;
  }
  const doc = new Y.Doc();
  const saved = await store.load(name);
  if (saved) Y.applyUpdate(doc, saved);
  return doc;
}

/** @param {Room} room @param {Uint8Array} message */
function broadcast(room, message) {
  for (const conn of room.conns.keys()) send(room, conn, message);
}

/** @param {Room} room @param {import('ws').WebSocket} conn @param {Uint8Array} message */
function send(room, conn, message) {
  if (conn.readyState !== conn.OPEN) {
    closeConn(room, conn);
    return;
  }
  conn.send(message, (err) => err && closeConn(room, conn));
}

/** @param {Room} room @param {import('ws').WebSocket} conn */
function closeConn(room, conn) {
  const owned = room.conns.get(conn);
  if (!owned) return;
  room.conns.delete(conn);
  awarenessProtocol.removeAwarenessStates(room.awareness, [...owned], null);
  conn.close();
  if (room.conns.size === 0) {
    // Last person left: save now and free the memory. A failed save must not crash the server.
    store
      .saveNow(room.name, Y.encodeStateAsUpdate(room.doc))
      .catch((err) => console.error(`[${room.name}] save failed`, err.message))
      .finally(() => {
        if (room.conns.size === 0 && rooms.get(room.name) === room) {
          room.doc.destroy();
          rooms.delete(room.name);
        }
      });
  }
}

/** @param {Room} room @param {import('ws').WebSocket} conn @param {Uint8Array} data */
function onMessage(room, conn, data) {
  try {
    const decoder = decoding.createDecoder(data);
    const encoder = encoding.createEncoder();
    const type = decoding.readVarUint(decoder);
    if (type === MESSAGE_SYNC) {
      // View-only visitors may ask for the document (step 1) but their changes are dropped.
      if (connInfo.get(conn)?.readOnly) {
        const peek = decoding.createDecoder(data);
        decoding.readVarUint(peek);
        if (decoding.readVarUint(peek) !== syncProtocol.messageYjsSyncStep1) return;
      }
      encoding.writeVarUint(encoder, MESSAGE_SYNC);
      syncProtocol.readSyncMessage(decoder, encoder, room.doc, conn);
      // Only reply when there is something to say (a sync step 2).
      if (encoding.length(encoder) > 1) send(room, conn, encoding.toUint8Array(encoder));
    } else if (type === MESSAGE_AWARENESS) {
      awarenessProtocol.applyAwarenessUpdate(
        room.awareness,
        decoding.readVarUint8Array(decoder),
        conn,
      );
    }
  } catch (err) {
    console.error(`[${room.name}] bad message`, err);
  }
}

// ---------- Access ----------

/** The room's creator key hash, recording this visitor's key when the room has none yet. */
async function creatorHash(name, key) {
  const stored = await store.loadKeyHash(name);
  if (stored || !key) return stored;
  return store.setKeyHash(name, hashKey(key));
}

/** @returns {Promise<{ allowed: boolean, readOnly: boolean, userId: string | null, isCreator: boolean }>} */
async function accessFor(name, { token, key }) {
  const [userId, keyHash, room] = await Promise.all([
    userFromToken(db, token),
    creatorHash(name, key),
    findRoom(db, name),
  ]);
  const isCreator = keyMatches(key, keyHash);
  const isMember =
    room?.visibility === 'private' && userId && room.owner_id !== userId
      ? (await membersOf(db, name, [userId])).has(userId)
      : false;
  const decision = decideAccess({
    kind: roomKind(name),
    room,
    hasKey: Boolean(keyHash),
    isCreator,
    userId,
    isMember,
  });
  return { ...decision, userId, isCreator, hasKey: Boolean(keyHash) };
}

/** Applies sharing changes (made private, set to view only, member removed) to open rooms. */
async function recheckRooms() {
  if (!db) return;
  for (const room of rooms.values()) {
    if (!room.conns.size) continue;
    try {
      const row = await findRoom(db, room.name);
      const conns = [...room.conns.keys()];
      const members =
        row?.visibility === 'private'
          ? await membersOf(
              db,
              room.name,
              conns.map((c) => connInfo.get(c)?.userId),
            )
          : new Set();
      for (const conn of conns) {
        const info = connInfo.get(conn);
        if (!info) continue;
        const decision = decideAccess({
          kind: roomKind(room.name),
          room: row,
          hasKey: info.hasKey,
          isCreator: info.isCreator,
          userId: info.userId,
          isMember: members.has(info.userId),
        });
        if (!decision.allowed) conn.close(4403, 'private');
        else if (info.readOnly !== decision.readOnly) {
          info.readOnly = decision.readOnly;
          send(room, conn, accessMessage(info.readOnly));
        }
      }
    } catch (err) {
      console.error(`[${room.name}] recheck failed`, err.message);
    }
  }
}
setInterval(() => recheckRooms(), RECHECK_MS).unref();

// ---------- Limits ----------

const connsPerIp = new Map();
const requestsPerIp = new Map();
setInterval(() => requestsPerIp.clear(), 60_000).unref();

function tooManyRequests(ip) {
  const n = (requestsPerIp.get(ip) || 0) + 1;
  requestsPerIp.set(ip, n);
  return n > MAX_REQUESTS_PER_MINUTE;
}

// ---------- Live quizzes ----------

const live = createLiveHub({
  async loadQuiz(quizId) {
    return readQuiz(await loadDoc(`quiz-${quizId}`));
  },
  async canHost(quizId, userId, key) {
    const name = `quiz-${quizId}`;
    const [keyHash, room] = await Promise.all([creatorHash(name, key), findRoom(db, name)]);
    return decideAccess({
      kind: 'quiz',
      room,
      hasKey: Boolean(keyHash),
      isCreator: keyMatches(key, keyHash),
      userId,
    }).allowed;
  },
  async saveResults(rows) {
    if (!db) return;
    for (const row of rows) {
      const err = await insertResult(db, row);
      if (err === 'guests-off') continue; // guest results need migration 0006
      if (err) console.error(`[live ${row.quiz_id}] save result: ${err}`);
    }
  },
});

// ---------- HTTP API ----------

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Chalkline-Key',
  'Access-Control-Max-Age': '600',
};

function json(res, status, body) {
  res.writeHead(status, { ...CORS, 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function html(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'",
    'Referrer-Policy': 'no-referrer',
  });
  res.end(body);
}

// ---------- Emails to tutors ----------

const mail = emailSettings();
let mailer = null;
if (db && !mail.missing.length) {
  mailer = await createMailer(mail);
  let warned = false;
  const round = async () => {
    try {
      const { sent, failed, off } = await sendJournalDigests({
        db,
        send: (m) => mailer.sendMail(m),
        settings: mail,
      });
      if (off && !warned) console.warn(`Journal emails waiting: ${off}`);
      warned = Boolean(off);
      if (sent || failed) console.log(`Journal emails: ${sent} sent, ${failed} failed`);
    } catch (err) {
      console.error('journal emails', err.message);
    }
  };
  setTimeout(round, 60_000).unref();
  setInterval(round, DIGEST_EVERY_MS).unref();
  console.log(`Journal emails on, from ${mail.user}`);
} else {
  const missing = db ? mail.missing : ['SUPABASE_URL', ...mail.missing];
  // On Render the emails are sent by GitHub Actions instead (send-journal-emails.js).
  console.log(
    `Journal emails not sent from this server (to send them here, set ${missing.join(', ')})`,
  );
}

/** The unsubscribe link: GET asks, POST (the button, or a mail app's one-click) turns off. */
async function emailsOff(req, res, url) {
  req.resume();
  const userId = url.searchParams.get('u');
  const ok = db && checkUnsubscribeToken(mail.secret, userId, url.searchParams.get('t'));
  if (!ok)
    return html(
      res,
      400,
      unsubscribePage({ error: 'This link is not valid.', webUrl: mail.webUrl }),
    );
  if (req.method === 'GET')
    return html(
      res,
      200,
      unsubscribePage({ action: `${url.pathname}${url.search}`, webUrl: mail.webUrl }),
    );
  await turnOffJournalEmails(db, userId);
  return html(res, 200, unsubscribePage({ done: true, webUrl: mail.webUrl }));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('too large'), { status: 413 }));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {});
      } catch {
        reject(Object.assign(new Error('bad json'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

/** Marked homework for the browser. Right answers are only shown when the attempt counts. */
function markedResult(quiz, responses, { showAnswers }) {
  const graded = gradeQuiz(quiz.questions, responses, quiz.settings);
  return {
    score: graded.score,
    total: graded.total,
    percent: graded.percent,
    results: graded.results,
    answers: showAnswers
      ? Object.fromEntries(quiz.questions.map((q) => [q.id, rightAnswer(q)]))
      : null,
  };
}

async function getQuiz(req, res, quizId) {
  const { token } = credentialsFromHeaders(req);
  const name = `quiz-${quizId}`;
  const [doc, room, userId] = await Promise.all([
    loadDoc(name),
    findRoom(db, name),
    userFromToken(db, token),
  ]);
  if (room?.visibility === 'private' && room.owner_id !== userId) {
    return json(res, 403, { error: 'private' });
  }
  const quiz = readQuiz(doc);
  let submitted = null;
  if (db && userId) {
    const prev = await homeworkResult(db, { userId }, quizId);
    if (prev) {
      submitted = {
        ...markedResult(quiz, prev.responses, { showAnswers: true }),
        responses: prev.responses,
        score: Number(prev.score),
        total: prev.total,
        percent: prev.total ? Math.round((Number(prev.score) / prev.total) * 100) : 0,
        submittedAt: Date.parse(prev.submitted_at),
      };
    }
  }
  return json(res, 200, {
    title: quiz.title,
    dueAt: quiz.dueAt,
    theme: quiz.theme,
    questions: quiz.questions.map(publicQuestion),
    accounts: Boolean(db),
    signedIn: Boolean(userId),
    submitted,
  });
}

async function submitQuiz(req, res, quizId) {
  const body = await readBody(req);
  const { token } = credentialsFromHeaders(req);
  const userId = await userFromToken(db, token);
  const quiz = readQuiz(await loadDoc(`quiz-${quizId}`));
  if (!quiz.questions.length) return json(res, 404, { error: 'This quiz has no questions.' });
  const responses = cleanResponses(quiz.questions, body.responses);

  const row = {
    quiz_id: quizId,
    quiz_title: quiz.title || 'Untitled quiz',
    responses,
    mode: 'homework',
    due_at: quiz.dueAt ? new Date(quiz.dueAt).toISOString() : null,
  };

  if (!db || !userId) {
    // A guest who gives their name hands it in, so the tutor sees it. Guests only see right
    // and wrong, never the right answers: otherwise they could read the answers, then sign
    // in and hand in a perfect score. Without a name it is a practice try.
    const guest = cleanGuest(body.guest);
    const practice = () =>
      json(res, 200, { ...markedResult(quiz, responses, { showAnswers: !db }), saved: false });
    if (!db || !guest) return practice();
    if (await homeworkResult(db, { guestId: guest.id }, quizId)) {
      return json(res, 409, { error: 'You have already handed in this quiz.' });
    }
    const marked = markedResult(quiz, responses, { showAnswers: false });
    const err = await insertResult(db, {
      ...row,
      guest_id: guest.id,
      guest_name: guest.name,
      score: marked.score,
      total: marked.total,
    });
    if (err === 'guests-off') return practice(); // migration 0006 not run yet
    if (err === 'already-submitted') {
      return json(res, 409, { error: 'You have already handed in this quiz.' });
    }
    if (err) return json(res, 500, { error: `Your answers were marked but not saved: ${err}` });
    return json(res, 200, { ...marked, saved: true, submittedAt: Date.now() });
  }

  if (await homeworkResult(db, { userId }, quizId)) {
    return json(res, 409, { error: 'You have already handed in this quiz.' });
  }
  const marked = markedResult(quiz, responses, { showAnswers: true });
  const err = await insertResult(db, {
    ...row,
    user_id: userId,
    score: marked.score,
    total: marked.total,
  });
  if (err === 'already-submitted') {
    return json(res, 409, { error: 'You have already handed in this quiz.' });
  }
  if (err) return json(res, 500, { error: `Your answers were marked but not saved: ${err}` });
  return json(res, 200, { ...marked, saved: true, submittedAt: Date.now() });
}

/** A guest's browser id and name, or null when either is missing or not allowed. */
function cleanGuest(guest) {
  if (!guest || typeof guest !== 'object') return null;
  const id = typeof guest.id === 'string' ? guest.id : '';
  const name = typeof guest.name === 'string' ? guest.name.trim().slice(0, 40) : '';
  return /^[A-Za-z0-9_-]{6,40}$/.test(id) && name ? { id, name } : null;
}

/**
 * Every attempt at a quiz, each answer marked and written out, for whoever made the quiz:
 * its owner, or the browser that started it. Students never get this.
 */
async function quizResultsFor(req, res, quizId) {
  const { token, key } = credentialsFromHeaders(req);
  const name = `quiz-${quizId}`;
  const userId = await userFromToken(db, token);
  // Only reads the creator's key: asking for results must never make you the creator, and
  // old quizzes without a key are not open here, because results name the students.
  const [keyHash, room] = await Promise.all([store.loadKeyHash(name), findRoom(db, name)]);
  const isOwner = Boolean(room && userId && room.owner_id === userId);
  if (!isOwner && !(keyHash && keyMatches(key, keyHash))) {
    return json(res, 403, { error: 'Only the person who made this quiz can see its results.' });
  }
  const quiz = readQuiz(await loadDoc(name));
  if (!db) return json(res, 200, { ...resultsView(quiz, [], {}), accounts: false });
  const rows = await quizResults(db, quizId);
  const names = await profileNames(
    db,
    rows.map((r) => r.user_id),
  );
  return json(res, 200, { ...resultsView(quiz, rows, names), accounts: true });
}

async function claim(req, res) {
  if (!db) return json(res, 503, { error: 'Accounts are not set up on this server.' });
  const body = await readBody(req);
  const { token, key } = credentialsFromHeaders(req);
  const { kind, id, title } = body;
  if (!['board', 'deck', 'quiz'].includes(kind) || !validId(id)) {
    return json(res, 400, { error: 'Bad room.' });
  }
  const userId = await userFromToken(db, token);
  if (!userId) return json(res, 401, { error: 'Sign in first.' });
  const name = kind === 'board' ? id : `${kind}-${id}`;

  const existing = await findRoom(db, name);
  if (existing) {
    return existing.owner_id === userId
      ? json(res, 200, { ok: true })
      : json(res, 409, { error: 'Someone else already saved this.' });
  }
  const keyHash = await creatorHash(name, key);
  // Without room keys (migration 0004 not run yet) anyone may save an unsaved room, as before.
  const keysOn = store.keysSupported !== false;
  if (keysOn && !keyMatches(key, keyHash)) {
    return json(res, 403, { error: 'Only the person who started this can save it.' });
  }
  await insertRoom(db, { id: roomIdFor(name), kind, ownerId: userId, title });
  return json(res, 200, { ok: true });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://local');
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS);
    res.end();
    return;
  }
  if (!url.pathname.startsWith('/api/')) {
    // Health check for the hosting platform.
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end(`chalkline sync ok, ${rooms.size} open rooms, ${live.sessions.size} live quizzes`);
    return;
  }
  if (tooManyRequests(clientIp(req))) return json(res, 429, { error: 'Too many requests.' });
  try {
    const quiz = url.pathname.match(/^\/api\/quiz\/([^/]+)(\/submit|\/results)?$/);
    if (quiz && validId(quiz[1])) {
      if (!quiz[2] && req.method === 'GET') return await getQuiz(req, res, quiz[1]);
      if (quiz[2] === '/submit' && req.method === 'POST')
        return await submitQuiz(req, res, quiz[1]);
      if (quiz[2] === '/results' && req.method === 'GET')
        return await quizResultsFor(req, res, quiz[1]);
    }
    if (url.pathname === '/api/claim' && req.method === 'POST') return await claim(req, res);
    if (url.pathname === '/api/emails/off' && (req.method === 'GET' || req.method === 'POST'))
      return await emailsOff(req, res, url);
    if (url.pathname === '/api/status' && req.method === 'GET') {
      // Room keys need migration 0004; asking for one finds out whether it has been run.
      await store.loadKeyHash('status-check');
      // Guest quiz results need migration 0006.
      return json(res, 200, {
        accounts: Boolean(db),
        keys: store.keysSupported !== false,
        guestResults: db ? await guestResultsSupported(db) : false,
        emails: Boolean(mailer),
      });
    }
    return json(res, 404, { error: 'Not found.' });
  } catch (err) {
    console.error(`${req.method} ${url.pathname}`, err.message);
    return json(res, err.status || 500, { error: err.status ? err.message : 'Server error.' });
  }
});

// ---------- WebSockets ----------

const wss = new WebSocketServer({
  server,
  maxPayload: MAX_MESSAGE,
  // Browsers offer "chalkline" plus their credentials; answer with "chalkline".
  handleProtocols: (protocols) => (protocols.has(PROTOCOL) ? PROTOCOL : false),
});

wss.on('connection', (conn, req) => {
  // Without a listener, a bad frame (for example one over MAX_MESSAGE) would crash the server.
  conn.on('error', (err) => console.error('socket error', err.code || err.message));
  const ip = clientIp(req);
  const open = (connsPerIp.get(ip) || 0) + 1;
  connsPerIp.set(ip, open);
  conn.on('close', () => {
    const n = (connsPerIp.get(ip) || 1) - 1;
    if (n <= 0) connsPerIp.delete(ip);
    else connsPerIp.set(ip, n);
  });
  if (open > MAX_CONNS_PER_IP) {
    conn.close(4429, 'too many connections');
    return;
  }

  const credentials = credentialsFromProtocols(req.headers['sec-websocket-protocol']);
  const path = (req.url || '/').split('?')[0];
  const liveMatch = path.match(/^\/live\/([^/]+)$/);
  if (liveMatch) {
    if (!validId(liveMatch[1])) {
      conn.close(4400, 'bad quiz id');
      return;
    }
    connectLive(conn, liveMatch[1], credentials).catch((err) => {
      console.error('live connect failed', err.message);
      conn.close(1011, 'server error');
    });
    return;
  }
  connectRoom(conn, req, credentials).catch((err) => {
    console.error('connect failed', err.message);
    conn.close(1011, 'server error');
  });
});

async function connectLive(conn, quizId, { token, key }) {
  const pending = [];
  let handler = null;
  conn.on('message', (msg) => {
    const text = msg.toString();
    if (handler) handler.message(text);
    else if (pending.length < 20) pending.push(text);
  });
  conn.on('close', () => handler?.close());
  const userId = await userFromToken(db, token);
  if (conn.readyState !== conn.OPEN) return;
  handler = live.connect(quizId, conn, { userId, key });
  for (const text of pending) handler.message(text);
}

async function connectRoom(conn, req, credentials) {
  const name = roomNameFromUrl(req.url);
  if (!name) {
    // 44xx tells the browser not to retry.
    conn.close(4400, 'bad room id');
    return;
  }
  conn.binaryType = 'arraybuffer';

  // Queue messages that arrive before access is checked and the saved board has loaded.
  const early = [];
  let room = null;
  let loaded = false;
  conn.on('message', (msg) => {
    const data = new Uint8Array(msg);
    if (loaded) onMessage(room, conn, data);
    else if (early.length < 200) early.push(data);
  });

  const access = await accessFor(name, credentials);
  if (!access.allowed) {
    // 4403 tells the browser not to retry: the room is private.
    conn.close(4403, 'private');
    return;
  }
  if (conn.readyState !== conn.OPEN) return;
  connInfo.set(conn, {
    userId: access.userId,
    isCreator: access.isCreator,
    hasKey: access.hasKey,
    readOnly: access.readOnly,
  });

  room = getRoom(name);
  room.conns.set(conn, new Set());
  conn.on('close', () => closeConn(room, conn));

  // Keep the connection alive and drop it if the browser stops answering.
  let alive = true;
  conn.on('pong', () => (alive = true));
  const ping = setInterval(() => {
    if (!alive) {
      clearInterval(ping);
      conn.terminate();
      return;
    }
    alive = false;
    conn.ping();
  }, 30_000);
  conn.on('close', () => clearInterval(ping));

  try {
    await room.ready;
  } catch {
    return; // getRoom already closed this connection
  }
  if (conn.readyState !== conn.OPEN) return;
  loaded = true;

  // Say whether this visitor may change the room, then start the sync:
  // send our state vector, then everyone's current presence.
  send(room, conn, accessMessage(access.readOnly));
  const encoder = encoding.createEncoder();
  encoding.writeVarUint(encoder, MESSAGE_SYNC);
  syncProtocol.writeSyncStep1(encoder, room.doc);
  send(room, conn, encoding.toUint8Array(encoder));

  const states = room.awareness.getStates();
  if (states.size > 0) {
    const aw = encoding.createEncoder();
    encoding.writeVarUint(aw, MESSAGE_AWARENESS);
    encoding.writeVarUint8Array(
      aw,
      awarenessProtocol.encodeAwarenessUpdate(room.awareness, [...states.keys()]),
    );
    send(room, conn, encoding.toUint8Array(aw));
  }

  for (const data of early) onMessage(room, conn, data);
}

server.listen(PORT, () => {
  console.log(`Chalkline sync server listening on ws://localhost:${PORT}`);
});

async function shutdown() {
  await Promise.allSettled(
    [...rooms.values()].map((r) => store.saveNow(r.name, Y.encodeStateAsUpdate(r.doc))),
  );
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
