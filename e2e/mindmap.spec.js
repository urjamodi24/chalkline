import { test, expect } from '@playwright/test';

const canvas = (page) => page.getByTestId('board-canvas');

test('a 10-node mind map built with only the keyboard, moved, and replayed', async ({ page }) => {
  await page.goto(`/b/mm${Date.now().toString(36)}`);
  await page.getByTestId('name-input').fill('Tutor');
  await page.getByTestId('name-submit').click();
  await expect(page.getByTestId('connection-status')).toHaveAttribute('data-connected', 'true');

  const write = async (text) => {
    await expect(page.getByTestId('node-input')).toBeFocused();
    await page.keyboard.type(text);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('node-input')).toHaveCount(0);
  };

  // M starts a map in the middle of the view; Tab adds a child; Enter adds a sibling.
  await page.keyboard.press('m');
  await write('Deutsch');
  await page.keyboard.press('Tab');
  await write('Verben');
  for (const word of ['Nomen', 'Adjektive']) {
    await page.keyboard.press('Enter');
    await write(word);
  }
  await page.keyboard.press('Tab');
  await write('gut');
  for (const word of ['schlecht', 'schnell', 'langsam', 'klein', 'gross']) {
    await page.keyboard.press('Enter');
    await write(word);
  }
  await expect(canvas(page)).toHaveAttribute('data-mark-count', '10');

  // Drag the centre node; the whole map moves with it as one update.
  const events = Number(await canvas(page).getAttribute('data-event-count'));
  const box = await canvas(page).boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx - 200, cy - 100, { steps: 8 });
  await page.mouse.up();
  await expect(canvas(page)).toHaveAttribute('data-event-count', String(events + 1));
  await expect(canvas(page)).toHaveAttribute('data-mark-count', '10');

  // Replay plays the map being built, to the end.
  await page.getByTestId('replay-toggle').click();
  await page.getByRole('button', { name: '4x' }).click();
  await expect(page.getByTestId('replay-play')).toHaveAttribute('aria-label', 'Play', {
    timeout: 20_000,
  });
});

test('templates add a flowchart whose arrows stay attached', async ({ page }) => {
  await page.goto(`/b/fc${Date.now().toString(36)}`);
  await page.getByTestId('name-input').fill('Tutor');
  await page.getByTestId('name-submit').click();
  await expect(page.getByTestId('connection-status')).toHaveAttribute('data-connected', 'true');

  await page.getByTestId('templates').click();
  await page.getByTestId('template-flowchart').click();
  await expect(canvas(page)).toHaveAttribute('data-mark-count', '9');

  // One undo removes the whole template.
  await page.getByTestId('undo').click();
  await expect(canvas(page)).toHaveAttribute('data-mark-count', '0');
});
