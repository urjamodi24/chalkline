import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkUnsubscribeToken,
  digestEmail,
  emailSettings,
  namesList,
  sendJournalDigests,
  unsubscribePage,
  unsubscribeToken,
  unsubscribeUrl,
} from './emails.js';

const TUTOR = '11111111-2222-4333-8444-555555555555';
const OTHER = '99999999-2222-4333-8444-555555555555';
const settings = {
  user: 'chalkline@gmail.com',
  pass: 'x',
  webUrl: 'https://web.example',
  publicUrl: 'https://sync.example',
  secret: 'secret',
};

describe('email settings', () => {
  test('lists what is missing, and reads Railway domain and spaced app passwords', () => {
    assert.deepEqual(emailSettings({}).missing, [
      'GMAIL_USER',
      'GMAIL_APP_PASSWORD',
      'WEB_URL',
      'PUBLIC_URL',
      'SUPABASE_SECRET_KEY',
    ]);
    const s = emailSettings({
      GMAIL_USER: ' me@gmail.com ',
      GMAIL_APP_PASSWORD: 'abcd efgh ijkl mnop',
      WEB_URL: 'https://web.example/',
      RAILWAY_PUBLIC_DOMAIN: 'sync.up.railway.app',
      SUPABASE_SECRET_KEY: 'k',
    });
    assert.deepEqual(s.missing, []);
    assert.equal(s.user, 'me@gmail.com');
    assert.equal(s.pass, 'abcdefghijklmnop');
    assert.equal(s.webUrl, 'https://web.example');
    assert.equal(s.publicUrl, 'https://sync.up.railway.app');
    assert.equal(
      emailSettings({ RENDER_EXTERNAL_URL: 'https://chalkline-sync.onrender.com/' }).publicUrl,
      'https://chalkline-sync.onrender.com',
    );
  });
});

describe('unsubscribe links', () => {
  test('a token works only for its own person and secret', () => {
    const t = unsubscribeToken('secret', TUTOR);
    assert.equal(checkUnsubscribeToken('secret', TUTOR, t), true);
    assert.equal(checkUnsubscribeToken('secret', OTHER, t), false);
    assert.equal(checkUnsubscribeToken('other secret', TUTOR, t), false);
    assert.equal(checkUnsubscribeToken('secret', TUTOR, `${t}x`), false);
    assert.equal(checkUnsubscribeToken('secret', TUTOR, null), false);
    assert.equal(checkUnsubscribeToken('', TUTOR, t), false);
    assert.equal(
      checkUnsubscribeToken('secret', 'not-an-id', unsubscribeToken('secret', 'not-an-id')),
      false,
    );
  });

  test('the link points at the sync server', () => {
    const url = new URL(unsubscribeUrl(settings, TUTOR));
    assert.equal(url.origin, 'https://sync.example');
    assert.equal(url.pathname, '/api/emails/off');
    assert.equal(url.searchParams.get('u'), TUTOR);
    assert.ok(checkUnsubscribeToken('secret', TUTOR, url.searchParams.get('t')));
  });
});

describe('the email', () => {
  test('names', () => {
    assert.equal(namesList([]), 'A student');
    assert.equal(namesList(['Riya']), 'Riya');
    assert.equal(namesList(['Riya', 'Sam']), 'Riya and Sam');
    assert.equal(namesList(['Riya', 'Sam', 'Ali']), 'Riya, Sam and Ali');
    assert.equal(namesList(['Riya', 'Sam', 'Ali', 'Jo', 'Mo']), 'Riya, Sam and 3 others');
    assert.equal(namesList(['Riya', 'Riya ', '']), 'Riya');
  });

  test('says who and how many, links to Progress, and never holds the entries', () => {
    const one = digestEmail({
      tutorName: 'Ms Shah',
      entries: 1,
      students: ['Riya'],
      webUrl: 'https://web.example',
      unsubscribe: 'https://sync.example/api/emails/off?u=1&t=2',
    });
    assert.equal(one.subject, 'Riya shared a journal entry with you');
    assert.match(one.text, /^Hi Ms Shah,/);
    assert.match(one.text, /https:\/\/web\.example\/dashboard/);
    assert.match(one.text, /Stop these emails: https:\/\/sync\.example/);
    const many = digestEmail({
      entries: 3,
      students: ['Riya', 'Sam'],
      webUrl: 'https://web.example',
      unsubscribe: 'u',
    });
    assert.equal(many.subject, 'Riya and Sam shared 3 journal entries with you');
    assert.match(many.text, /^Hi,/);
    assert.match(many.html, /Read them on Progress/);
  });

  test('names are escaped in the HTML', () => {
    const { html } = digestEmail({
      entries: 1,
      students: ['<img src=x onerror=alert(1)>'],
      webUrl: 'https://web.example',
      unsubscribe: 'u',
    });
    assert.ok(!html.includes('<img'));
    assert.ok(html.includes('&lt;img'));
  });

  test('the unsubscribe page asks first, then confirms', () => {
    assert.match(unsubscribePage({ action: '/api/emails/off?u=1&amp;t=2' }), /<form method="post"/);
    assert.match(unsubscribePage({ done: true }), /won't get emails/);
    assert.match(unsubscribePage({ error: 'This link is not valid.' }), /not valid/);
  });
});

/** Just enough of supabase-js for sendJournalDigests. */
function fakeDb({ rows = [], rpcError = null, emails = {}, profiles = {} } = {}) {
  const updates = [];
  const db = {
    updates,
    profiles,
    rpc: async () => ({ data: rpcError ? null : rows, error: rpcError }),
    auth: {
      admin: {
        getUserById: async (id) =>
          emails[id]
            ? { data: { user: { email: emails[id] } }, error: null }
            : { data: null, error: { message: 'no' } },
      },
    },
    from() {
      let fields;
      const filters = [];
      const run = () => {
        const id = filters.find((f) => f[0] === 'id')?.[1];
        const p = profiles[id];
        const ok = p && filters.every(([k, v]) => k === 'id' || (p[k] ?? null) === v);
        if (ok) {
          Object.assign(p, fields);
          updates.push({ id, ...fields });
        }
        return { data: ok ? [{ id }] : [], error: null };
      };
      const q = {
        update(f) {
          fields = f;
          return q;
        },
        eq(k, v) {
          filters.push([k, v]);
          return q;
        },
        is(k, v) {
          filters.push([k, v]);
          return q;
        },
        select: async () => run(),
        then: (resolve) => resolve(run()),
      };
      return q;
    },
  };
  return db;
}

const row = (over = {}) => ({
  tutor_id: TUTOR,
  tutor_name: 'Ms Shah',
  emailed_at: null,
  upto: '2026-12-08T10:00:00.000Z',
  entries: '2',
  students: ['Riya'],
  ...over,
});

describe('sending', () => {
  test('sends one email per tutor and marks them', async () => {
    const db = fakeDb({
      rows: [row()],
      emails: { [TUTOR]: 'tutor@example.com' },
      profiles: { [TUTOR]: { journal_emailed_at: null } },
    });
    const sent = [];
    const result = await sendJournalDigests({ db, settings, send: async (m) => sent.push(m) });
    assert.deepEqual(result, { sent: 1, failed: 0 });
    assert.equal(sent[0].to, 'tutor@example.com');
    assert.equal(sent[0].subject, 'Riya shared 2 journal entries with you');
    assert.deepEqual(sent[0].from, { name: 'Chalkline', address: 'chalkline@gmail.com' });
    assert.match(
      sent[0].headers['List-Unsubscribe'],
      /^<https:\/\/sync\.example\/api\/emails\/off\?/,
    );
    assert.equal(db.profiles[TUTOR].journal_emailed_at, '2026-12-08T10:00:00.000Z');
  });

  test('puts the mark back when sending fails, so the next round tries again', async () => {
    const before = '2026-12-01T09:00:00.000Z';
    const db = fakeDb({
      rows: [row({ emailed_at: before })],
      emails: { [TUTOR]: 'tutor@example.com' },
      profiles: { [TUTOR]: { journal_emailed_at: before } },
    });
    const log = { warn() {}, log() {} };
    const result = await sendJournalDigests({
      db,
      settings,
      log,
      send: async () => {
        throw Object.assign(new Error('nope'), { code: 'EAUTH' });
      },
    });
    assert.deepEqual(result, { sent: 0, failed: 1 });
    assert.equal(db.profiles[TUTOR].journal_emailed_at, before);
  });

  test('skips a tutor someone else already marked since the list was made', async () => {
    const db = fakeDb({
      rows: [row()],
      emails: { [TUTOR]: 'tutor@example.com' },
      profiles: { [TUTOR]: { journal_emailed_at: '2026-12-08T09:59:00.000Z' } },
    });
    const sent = [];
    const result = await sendJournalDigests({ db, settings, send: async (m) => sent.push(m) });
    assert.deepEqual(result, { sent: 0, failed: 0 });
    assert.equal(sent.length, 0);
  });

  test('waits quietly until migration 0010 is run', async () => {
    const db = fakeDb({ rpcError: { code: 'PGRST202', message: 'not found' } });
    const result = await sendJournalDigests({ db, settings, send: async () => assert.fail() });
    assert.match(result.off, /0010/);
  });
});
