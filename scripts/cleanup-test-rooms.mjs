/**
 * Lists, and with --delete removes, the rooms that the end-to-end tests leave behind in
 * Supabase: boards, decks and quizzes whose ids are a test prefix plus a timestamp, such as
 * "e2elx9k2a1b" or "deck-gmlx9k2a1b". Also removes the matching rows in `rooms`, and the
 * sync server's file copies when DATA_DIR is given.
 *
 *   node scripts/cleanup-test-rooms.mjs            # dry run: only prints what it would remove
 *   node scripts/cleanup-test-rooms.mjs --delete   # removes them
 *
 * Reads SUPABASE_URL and SUPABASE_SECRET_KEY from the environment or apps/sync/.env.
 * Better still, point the tests at a separate dev Supabase project (see the README).
 */
import { readFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';

const PREFIXES = [
  'e2e',
  'gm',
  'hw',
  'hu',
  'lv',
  'lr',
  'ow',
  'jr',
  'qz',
  'ds',
  'dc',
  'sp',
  'mm',
  'fc',
  'pg',
];
// A test id is a prefix plus Date.now() in base 36 (8 characters until the year 2059).
const TEST_ID = new RegExp(`^(deck-|quiz-)?(${PREFIXES.join('|')})[0-9a-z]{8}$`);

function readEnv(file) {
  try {
    return Object.fromEntries(
      readFileSync(file, 'utf8')
        .split(/\r?\n/)
        .filter((l) => /^[A-Z_]+=/.test(l))
        .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]),
    );
  } catch {
    return {};
  }
}

const env = { ...readEnv('apps/sync/.env'), ...process.env };
const remove = process.argv.includes('--delete');

async function fromSupabase() {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) {
    console.log('No SUPABASE_URL / SUPABASE_SECRET_KEY: skipping the database.');
    return;
  }
  const db = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false },
  });
  const names = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from('room_states')
      .select('room_id')
      .range(from, from + 999);
    if (error) throw error;
    names.push(...data.map((r) => r.room_id).filter((n) => TEST_ID.test(n)));
    if (data.length < 1000) break;
  }
  // `rooms` uses the bare id; room_states uses "deck-<id>" and "quiz-<id>" for those kinds.
  const ids = names.map((n) => n.replace(/^(deck|quiz)-/, ''));
  console.log(`${names.length} test rooms in the database${names.length ? ':' : '.'}`);
  for (const n of names) console.log(`  ${n}`);
  if (!remove || !names.length) return;
  for (let i = 0; i < names.length; i += 200) {
    const states = await db
      .from('room_states')
      .delete()
      .in('room_id', names.slice(i, i + 200));
    if (states.error) throw states.error;
    const rooms = await db
      .from('rooms')
      .delete()
      .in('id', ids.slice(i, i + 200));
    if (rooms.error) throw rooms.error;
  }
  console.log('Removed them.');
}

function fromFiles() {
  const dir = env.DATA_DIR;
  if (!dir) return;
  let files = [];
  try {
    files = readdirSync(dir).filter((f) => TEST_ID.test(f.replace(/\.(bin|key)$/, '')));
  } catch {
    return;
  }
  console.log(`${files.length} test room files in ${dir}.`);
  if (remove) for (const f of files) rmSync(join(dir, f));
}

await fromSupabase();
fromFiles();
if (!remove) console.log('Dry run: nothing removed. Run again with --delete to remove them.');
