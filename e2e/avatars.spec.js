import { test, expect } from '@playwright/test';

test('a guest picks a drawn avatar; others see it in the top bar and on the cursor', async ({
  browser,
}) => {
  const board = `e2eav${Date.now().toString(36)}`;
  const alice = await (await browser.newContext()).newPage();
  await alice.goto(`/b/${board}`);
  await alice.getByTestId('name-input').fill('Alice');
  await alice.getByTestId('avatar-fox').click();
  await expect(alice.getByTestId('avatar-fox')).toHaveAttribute('aria-checked', 'true');
  await alice.getByTestId('name-submit').click();
  await expect(alice.getByTestId('connection-status')).toHaveAttribute('data-connected', 'true');
  await expect(alice.getByTestId('edit-me').locator('[data-avatar]')).toHaveAttribute(
    'data-avatar',
    'builtin:fox',
  );

  // Bob joins without a picture: he keeps the letter.
  const bob = await (await browser.newContext()).newPage();
  await bob.goto(`/b/${board}`);
  await bob.getByTestId('name-input').fill('Bob');
  await bob.getByTestId('name-submit').click();
  await expect(bob.getByTestId('edit-me').locator('[data-avatar]')).toHaveAttribute(
    'data-avatar',
    'letter',
  );
  await expect(bob.locator('[title="Alice"][data-avatar="builtin:fox"]')).toBeVisible();

  await alice.mouse.move(400, 400);
  await expect(bob.getByTestId('peer-cursor').locator('[data-avatar]')).toHaveAttribute(
    'data-avatar',
    'builtin:fox',
  );

  // Alice changes her picture by clicking her own face; Bob sees the change, and it is
  // remembered in her browser.
  await alice.getByTestId('edit-me').click();
  await expect(alice.getByTestId('name-input')).toHaveValue('Alice');
  await alice.getByTestId('avatar-owl').click();
  await alice.getByTestId('name-submit').click();
  await expect(bob.locator('[title="Alice"][data-avatar="builtin:owl"]')).toBeVisible();
  await alice.reload();
  await expect(alice.getByTestId('edit-me').locator('[data-avatar]')).toHaveAttribute(
    'data-avatar',
    'builtin:owl',
  );
});

test('an avatar from a stranger that is not ours is shown as a letter', async ({ browser }) => {
  // A guest who edits their browser storage to point at another site's picture.
  const board = `e2eav${Date.now().toString(36)}x`;
  const page = await (await browser.newContext()).newPage();
  await page.goto('/');
  await page.evaluate(() =>
    localStorage.setItem(
      'chalkline:user',
      JSON.stringify({
        id: 'tester123',
        name: 'Mallory',
        color: '#e4572e',
        avatar: 'https://evil.example/track.png',
      }),
    ),
  );
  await page.goto(`/b/${board}`);
  await expect(page.getByTestId('edit-me').locator('[data-avatar]')).toHaveAttribute(
    'data-avatar',
    'letter',
  );
  await expect(page.locator('img[src*="evil.example"]')).toHaveCount(0);
});
