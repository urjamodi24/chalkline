import { test, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { SYNC_HTTP, syncStatus } from './helpers.js';

/**
 * Accounts and private boards, against a real Supabase project.
 *
 * This creates two throwaway test accounts with the secret key, so it only runs when
 * E2E_SUPABASE=1 is set and apps/sync/.env holds SUPABASE_URL and SUPABASE_SECRET_KEY.
 * The accounts are deleted again at the end.
 */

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
const enabled = process.env.E2E_SUPABASE === '1' && env.SUPABASE_URL && env.SUPABASE_SECRET_KEY;

test.describe('accounts', () => {
  test.skip(!enabled, 'set E2E_SUPABASE=1 to run against Supabase');
  // Four browsers, and a dev server that compiles each page on its first visit.
  test.setTimeout(180_000);

  const admin = enabled
    ? createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } })
    : null;
  const users = [];

  async function makeUser(name) {
    const email = `chalkline-e2e-${name}-${Date.now()}@example.com`;
    const password = `pw-${Math.random().toString(36).slice(2)}-${Date.now()}`;
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error) throw error;
    users.push(data.user.id);
    const client = createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false },
    });
    const { data: signedIn, error: err } = await client.auth.signInWithPassword({
      email,
      password,
    });
    if (err) throw err;
    return signedIn.session;
  }

  /** Opens a browser already signed in, by handing it the session the way supabase-js stores it. */
  async function signedInPage(browser, session) {
    const ref = new URL(env.SUPABASE_URL).hostname.split('.')[0];
    const context = await browser.newContext();
    await context.addInitScript(
      ([key, value]) => window.localStorage.setItem(key, value),
      [`sb-${ref}-auth-token`, JSON.stringify(session)],
    );
    return context.newPage();
  }

  test.afterAll(async () => {
    for (const id of users) await admin.auth.admin.deleteUser(id);
  });

  test('a private board is saved, and a second account cannot open it by its link', async ({
    browser,
  }) => {
    const owner = await signedInPage(browser, await makeUser('owner'));
    await owner.goto('/boards');
    await owner.getByTestId('new-board').click();
    await owner.waitForURL(/\/b\//);
    const url = owner.url();
    const roomId = url.split('/b/')[1];
    await expect(owner.getByTestId('connection-status')).toHaveAttribute('data-connected', 'true');

    // Draw, then make the board private from My boards.
    await owner.mouse.move(300, 300);
    await owner.mouse.down();
    await owner.mouse.move(500, 360, { steps: 10 });
    await owner.mouse.up();
    await expect(owner.getByTestId('board-canvas')).toHaveAttribute('data-mark-count', '1');
    // Give the stroke time to reach the sync server and be saved before leaving the page.
    await owner.waitForTimeout(1500);
    await owner.goto('/boards');
    await expect(owner.getByTestId('board-row')).toHaveCount(1);
    await owner.getByTestId('visibility-toggle').selectOption('private');
    await expect(owner.getByTestId('visibility-toggle')).toHaveValue('private');
    await owner.waitForTimeout(500);

    // Another account with the exact link is turned away by the sync server.
    const stranger = await signedInPage(browser, await makeUser('stranger'));
    await stranger.goto(`/b/${roomId}`);
    await expect(stranger.getByTestId('private-notice')).toBeVisible();

    // So is a guest.
    const guest = await (await browser.newContext()).newPage();
    await guest.goto(`/b/${roomId}`);
    await guest.getByTestId('name-input').fill('Guest');
    await guest.getByTestId('name-submit').click();
    await expect(guest.getByTestId('private-notice')).toBeVisible();

    // The owner still gets in, and the stroke was saved.
    await owner.goto(url);
    await expect(owner.getByTestId('board-canvas')).toHaveAttribute('data-mark-count', '1');
  });

  /** A database client acting as the signed-in person, so row level security applies. */
  function asUser(session) {
    return createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false },
      global: { headers: { Authorization: `Bearer ${session.access_token}` } },
    });
  }

  /** Saves a room to an account the way the app does: through the sync server, with a room key. */
  async function claim(session, kind, id, key = randomBytes(18).toString('base64url')) {
    const res = await fetch(`${SYNC_HTTP}/api/claim`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        'X-Chalkline-Key': key,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ kind, id, title: '' }),
    });
    return res.status;
  }

  test('a journal entry stays hidden from the tutor until the student shares it', async () => {
    const tutorSession = await makeUser('tutor');
    const studentSession = await makeUser('student');
    const tutor = asUser(tutorSession);
    const student = asUser(studentSession);
    const { keys } = await syncStatus();
    const deckId = `jr${Date.now().toString(36)}`;

    expect(await claim(tutorSession, 'deck', deckId)).toBe(200);
    if (keys) {
      // Rooms can only be saved through the sync server (migration 0004).
      const direct = await student.from('rooms').insert({ id: `${deckId}x`, kind: 'deck' });
      expect(direct.error).not.toBeNull();
    }

    const entry = (shared, learned) =>
      student
        .from('journal_entries')
        .insert({ room_id: deckId, learned, confidence: 3, shared })
        .select('id')
        .single();
    const privateEntry = await entry(false, 'private thoughts');
    expect(privateEntry.error).toBeNull();
    expect((await entry(true, 'shared thoughts')).error).toBeNull();

    // The tutor sees only the shared entry.
    let seen = await tutor.from('journal_entries').select('learned');
    expect(seen.error).toBeNull();
    expect(seen.data.map((e) => e.learned)).toEqual(['shared thoughts']);

    // Once the student shares the private one, the tutor sees it too.
    const update = await student
      .from('journal_entries')
      .update({ shared: true })
      .eq('id', privateEntry.data.id);
    expect(update.error).toBeNull();
    seen = await tutor.from('journal_entries').select('learned');
    expect(seen.data.map((e) => e.learned).sort()).toEqual(['private thoughts', 'shared thoughts']);

    // The tutor cannot change the student's entries.
    const edit = await tutor
      .from('journal_entries')
      .update({ learned: 'changed by tutor' })
      .eq('id', privateEntry.data.id)
      .select('id');
    expect(edit.data).toEqual([]);

    // And a homework result on the tutor's quiz is visible to the tutor.
    const quizId = `qz${Date.now().toString(36)}`;
    expect(await claim(tutorSession, 'quiz', quizId)).toBe(200);
    const row = { quiz_id: quizId, quiz_title: 'Test', score: 3, total: 5, mode: 'homework' };
    if (keys) {
      // Students cannot write their own score; only the sync server marks and saves it.
      const forged = await student.from('quiz_results').insert({ ...row, score: 5 });
      expect(forged.error).not.toBeNull();
    }
    const userId = studentSession.user.id;
    const result = await admin.from('quiz_results').insert({ ...row, user_id: userId });
    expect(result.error).toBeNull();
    const results = await tutor.from('quiz_results').select('score').eq('quiz_id', quizId);
    expect(results.data.map((r) => Number(r.score))).toEqual([3]);
  });

  test('a student joins a tutor by invite link and shares entries with them (0008)', async ({
    browser,
  }) => {
    const tutorSession = await makeUser('tutor2');
    const studentSession = await makeUser('student2');
    const strangerSession = await makeUser('stranger');
    const tutor = asUser(tutorSession);
    const student = asUser(studentSession);
    const stranger = asUser(strangerSession);
    const tutorId = tutorSession.user.id;
    const studentId = studentSession.user.id;
    const code = `e2e${Date.now().toString(36)}abc`;

    const invite = await tutor.from('tutor_invites').insert({ code });
    test.skip(Boolean(invite.error), 'migration 0008 has not been run');
    await tutor.from('profiles').update({ display_name: 'Ms Tutor' }).eq('id', tutorId);

    // Nobody can make themselves someone's student without the link.
    const forced = await student
      .from('tutor_students')
      .insert({ tutor_id: tutorId, student_id: studentId });
    expect(forced.error).not.toBeNull();
    // Sharing with someone who is not your tutor is refused.
    const early = await student
      .from('journal_entries')
      .insert({ learned: 'too early', confidence: 3, shared: true, shared_with: tutorId });
    expect(early.error).not.toBeNull();

    // The student opens the link in the browser and accepts.
    const page = await (await browser.newContext()).newPage();
    await page.goto('/');
    await page.evaluate(
      ([key, session]) => localStorage.setItem(key, JSON.stringify(session)),
      [`sb-${new URL(env.SUPABASE_URL).hostname.split('.')[0]}-auth-token`, studentSession],
    );
    await page.goto(`/join/${code}`);
    await expect(page.getByTestId('join-tutor-name')).toHaveText('Ms Tutor');
    await page.getByTestId('join-accept').click();
    await expect(page.getByTestId('join-done')).toContainText('Ms Tutor');

    // Now an entry written on Progress can be shared with the tutor in two taps.
    await page.goto('/dashboard');
    await expect(page.getByTestId('my-tutor')).toContainText('Ms Tutor');
    await page.getByTestId('journal-write').click();
    await page.getByTestId('journal-learned').fill('Shared from Progress');
    await page.getByTestId('journal-share').selectOption({ label: 'Ms Tutor (your tutor)' });
    await expect(page.getByTestId('journal-share-note')).toContainText('Shared with Ms Tutor');
    await page.getByTestId('journal-save').click();
    await expect(page.getByTestId('journal-saved')).toContainText('Ms Tutor can read it now');

    // The tutor sees it, and only the tutor.
    const seen = await tutor.from('journal_entries').select('learned');
    expect(seen.data.map((e) => e.learned)).toEqual(['Shared from Progress']);
    expect((await stranger.from('journal_entries').select('learned')).data).toEqual([]);
    const { count } = await tutor
      .from('journal_entries')
      .select('id', { count: 'exact', head: true })
      .eq('shared', true)
      .neq('user_id', tutorId);
    expect(count).toBe(1);

    // The student ends the link: the tutor stops seeing their entries.
    expect(
      (await student.from('tutor_students').delete().eq('tutor_id', tutorId)).error,
    ).toBeNull();
    expect((await tutor.from('journal_entries').select('learned')).data).toEqual([]);
  });

  test("a guest's boards and decks are saved to the account at sign-in", async ({ browser }) => {
    const page = await (await browser.newContext()).newPage();

    // As a guest, start a board and a deck in this browser.
    await page.goto('/boards');
    await page.getByTestId('new-board').click();
    await page.waitForURL(/\/b\//);
    const boardId = page.url().split('/b/')[1];
    const nameInput = page.getByTestId('name-input');
    if (await nameInput.isVisible().catch(() => false)) {
      await nameInput.fill('Guest');
      await page.getByTestId('name-submit').click();
    }
    await expect(page.getByTestId('connection-status')).toHaveAttribute('data-connected', 'true');
    const deckId = `gd${Date.now().toString(36)}`;
    await page.goto(`/d/${deckId}`);
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('chalkline:decks') || ''))
      .toContain(deckId);

    // Sign in, in the same browser.
    const session = await makeUser('guest');
    const ref = new URL(env.SUPABASE_URL).hostname.split('.')[0];
    await page.evaluate(
      ([key, value]) => localStorage.setItem(key, value),
      [`sb-${ref}-auth-token`, JSON.stringify(session)],
    );
    await page.goto('/boards');

    // Both are saved to the account in the background, without opening them again.
    await expect
      .poll(
        async () => {
          const { data } = await admin.from('rooms').select('id').eq('owner_id', session.user.id);
          return (data || []).map((r) => r.id).sort();
        },
        { timeout: 30_000 },
      )
      .toEqual([boardId, deckId].sort());

    // And the board list reloads to show the board as saved, not "In this browser".
    await expect(page.getByTestId('board-row')).toHaveCount(1);
    await expect(page.getByTestId('board-row')).not.toHaveAttribute('data-local', 'true');
  });

  test('a new board that could not be saved says so on the board', async ({ browser }) => {
    const page = await signedInPage(browser, await makeUser('offline'));
    // The home page's button (My boards has its own, which shows the error and stays put).
    await page.goto('/');
    // The sync server refuses every save while this is in place.
    const failClaim = (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: '{"error":"Server error."}',
      });
    await page.route('**/api/claim', failClaim);
    await page.getByTestId('new-board').first().click();
    await page.waitForURL(/\/b\//);
    await expect(page.getByTestId('board-save-error')).toContainText('Server error.');
    await expect(page.getByTestId('save-board')).toBeVisible();

    // Once the server works again, "Save to my boards" saves it and the message goes.
    await page.unroute('**/api/claim', failClaim);
    await page.getByTestId('save-board').click();
    await expect(page.getByTestId('save-board')).toBeHidden();
    await expect(page.getByTestId('board-save-error')).toBeHidden();
  });

  test('a tutor is due one email about shared entries, and can turn it off (0010)', async ({
    browser,
  }) => {
    const tutorSession = await makeUser('mailtutor');
    const studentSession = await makeUser('mailstudent');
    const tutorId = tutorSession.user.id;
    const studentId = studentSession.user.id;
    const due = async () => {
      const { data, error } = await admin.rpc('journal_email_digests');
      return { error, row: (data || []).find((r) => r.tutor_id === tutorId) };
    };
    test.skip(Boolean((await due()).error), 'migration 0010 has not been run');

    await admin.from('profiles').update({ display_name: 'Ms Mail' }).eq('id', tutorId);
    await admin.from('profiles').update({ display_name: 'Riya' }).eq('id', studentId);
    // The tutor's deck, and entries about it: two shared an hour ago, one private, one too new.
    const deckId = `em${Date.now().toString(36)}`;
    expect(await claim(tutorSession, 'deck', deckId)).toBe(200);
    const hourAgo = new Date(Date.now() - 3600_000).toISOString();
    const entry = (shared, created_at) => ({
      user_id: studentId,
      room_id: deckId,
      learned: 'something',
      confidence: 3,
      shared,
      created_at,
    });
    const added = await admin
      .from('journal_entries')
      .insert([
        entry(true, hourAgo),
        entry(true, hourAgo),
        entry(false, hourAgo),
        entry(true, new Date().toISOString()),
      ])
      .select('id');
    expect(added.error).toBeNull();
    const newest = added.data[3].id;

    // Two entries, from Riya. The one shared just now waits for the next email.
    let { row } = await due();
    expect(row).toMatchObject({ tutor_name: 'Ms Mail', entries: 2, students: ['Riya'] });

    // People cannot ask the database for this list themselves.
    const asTutor = await asUser(tutorSession).rpc('journal_email_digests');
    expect(asTutor.error).not.toBeNull();

    // Once emailed, nothing more is due that day.
    await admin.from('profiles').update({ journal_emailed_at: row.upto }).eq('id', tutorId);
    expect((await due()).row).toBeUndefined();

    // A day later (everything moved back a day), only the entry that was too new is due.
    const dayBack = (iso) => new Date(Date.parse(iso) - 24 * 3600_000).toISOString();
    await admin
      .from('profiles')
      .update({ journal_emailed_at: dayBack(row.upto) })
      .eq('id', tutorId);
    await admin
      .from('journal_entries')
      .update({ created_at: dayBack(hourAgo) })
      .eq('user_id', studentId)
      .neq('id', newest);
    await admin.from('journal_entries').update({ created_at: hourAgo }).eq('id', newest);
    ({ row } = await due());
    expect(row?.entries).toBe(1);

    // Turning it off on Progress stops it.
    const page = await signedInPage(browser, tutorSession);
    await page.goto('/dashboard');
    const box = page.getByTestId('journal-emails');
    await expect(box).toBeChecked();
    await box.uncheck();
    await expect(box).not.toBeChecked();
    await expect
      .poll(async () => {
        const { data } = await admin
          .from('profiles')
          .select('journal_emails')
          .eq('id', tutorId)
          .single();
        return data.journal_emails;
      })
      .toBe(false);
    expect((await due()).row).toBeUndefined();
  });
});
