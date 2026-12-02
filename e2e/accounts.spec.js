import { test, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';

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
    await owner.goto('/boards');
    await expect(owner.getByTestId('board-row')).toHaveCount(1);
    await owner.getByTestId('visibility-toggle').click();
    await expect(owner.getByTestId('visibility-toggle')).toHaveText(/Private/);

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
});
