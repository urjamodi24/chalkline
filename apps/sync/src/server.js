/**
 * Chalkline sync server.
 *
 * Each board is a Yjs document. Browsers connect over a WebSocket at
 * ws://host/<roomId> and speak the standard y-websocket protocol:
 *   - sync messages carry document updates (the strokes),
 *   - awareness messages carry who is here and where their cursor is.
 * The server keeps one document per room in memory, forwards updates to everyone
 * else in the room, and saves each document so a board survives restarts:
 * to Supabase when SUPABASE_URL and SUPABASE_SECRET_KEY are set, otherwise to disk.
 * With Supabase, private rooms only accept people who send a valid sign-in token
 * (?token=...) and are the owner or a member.
 */
import http from 'node:http';
import { WebSocketServer } from 'ws';
import * as Y from 'yjs';
import * as syncProtocol from 'y-protocols/sync';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';
import { createFileStore } from './store.js';
import { adminClient, checkAccess, createSupabaseStore } from './supabase.js';

const MESSAGE_SYNC = 0;
const MESSAGE_AWARENESS = 1;

const PORT = Number(process.env.PORT || 1234);
const db = adminClient();
const store = db
  ? createSupabaseStore(db)
  : createFileStore(process.env.DATA_DIR || new URL('../data', import.meta.url));
console.log(db ? 'Saving rooms to Supabase' : 'Saving rooms to disk (Supabase not configured)');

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

/** Room ids come from the URL, so keep them to a safe set of characters. */
export function roomNameFromUrl(url = '/') {
  const name = decodeURIComponent(url.split('?')[0].replace(/^\/+/, ''));
  return /^[a-zA-Z0-9_-]{1,64}$/.test(name) ? name : null;
}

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
    // Last person left: save now and free the memory.
    store.saveNow(room.name, Y.encodeStateAsUpdate(room.doc)).finally(() => {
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

const server = http.createServer((req, res) => {
  // Health check for the hosting platform.
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end(`chalkline sync ok, ${rooms.size} open rooms`);
});

const wss = new WebSocketServer({ server });

wss.on('connection', async (conn, req) => {
  const name = roomNameFromUrl(req.url);
  if (!name) {
    conn.close(1008, 'bad room id');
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
    else early.push(data);
  });

  if (db) {
    const token = new URL(req.url, 'http://local').searchParams.get('token') || null;
    try {
      const { allowed } = await checkAccess(db, name, token);
      if (!allowed) {
        // 4403 tells the browser not to retry: the room is private.
        conn.close(4403, 'private');
        return;
      }
    } catch (err) {
      console.error(err.message);
      conn.close(1011, 'server error');
      return;
    }
    if (conn.readyState !== conn.OPEN) return;
  }

  room = getRoom(name);
  room.conns.set(conn, new Set());
  conn.on('close', () => closeConn(room, conn));

  // Keep the connection alive and drop it if the browser stops answering.
  let alive = true;
  conn.on('pong', () => (alive = true));
  const ping = setInterval(() => {
    if (!alive) {
      clearInterval(ping);
      closeConn(room, conn);
      return;
    }
    alive = false;
    conn.ping();
  }, 30_000);
  conn.on('close', () => clearInterval(ping));

  await room.ready;
  loaded = true;

  // Start the sync: send our state vector, then everyone's current presence.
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
});

server.listen(PORT, () => {
  console.log(`Chalkline sync server listening on ws://localhost:${PORT}`);
});

async function shutdown() {
  await Promise.all(
    [...rooms.values()].map((r) => store.saveNow(r.name, Y.encodeStateAsUpdate(r.doc))),
  );
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
