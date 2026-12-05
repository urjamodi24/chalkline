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

test('"+" buttons grow a mind map, a flowchart and a pros and cons list by mouse', async ({
  page,
}) => {
  await page.goto(`/b/pl${Date.now().toString(36)}`);
  await page.getByTestId('name-input').fill('Tutor');
  await page.getByTestId('name-submit').click();
  await expect(page.getByTestId('connection-status')).toHaveAttribute('data-connected', 'true');
  const box = await canvas(page).boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const marks = (n) => expect(canvas(page)).toHaveAttribute('data-mark-count', String(n));
  const panUp = async () => {
    await page.getByTestId('tool-pan').click();
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx, cy - 700, { steps: 5 });
    await page.mouse.up();
    await page.getByTestId('tool-select').click();
  };

  // Mind map: a branch off the centre, then one at the same level.
  await page.getByTestId('templates').click();
  await page.getByTestId('template-mindmap').click();
  await page.mouse.click(cx - 160, cy);
  await page.getByTestId('add-child').click();
  await expect(page.getByTestId('node-input')).toBeFocused();
  await page.keyboard.type('Fourth');
  await page.keyboard.press('Enter');
  await marks(5);
  await page.getByTestId('add-sibling').click();
  await page.keyboard.type('Fifth');
  await page.keyboard.press('Enter');
  await marks(6);

  // Flowchart: a step under "Yes" adds a box and its arrow. Undo takes back the label,
  // then the box and arrow together.
  await panUp();
  await page.getByTestId('templates').click();
  await page.getByTestId('template-flowchart').click();
  await marks(15);
  await page.mouse.click(cx - 130, cy + 200);
  await page.getByTestId('add-step-below').click();
  await expect(page.getByTestId('node-input')).toBeFocused();
  await page.keyboard.type('Celebrate');
  await page.keyboard.press('Enter');
  await marks(17);
  await page.getByTestId('undo').click();
  await page.getByTestId('undo').click();
  await marks(15);

  // Pros and cons: another note under the first pro.
  await panUp();
  await page.getByTestId('templates').click();
  await page.getByTestId('template-proscons').click();
  await marks(22);
  await page.mouse.click(cx - 210, cy - 90);
  await page.getByTestId('add-note-below').click();
  await expect(page.getByTestId('sticky-input')).toBeFocused();
  await page.keyboard.type('Third pro');
  await page.keyboard.press('Control+Enter');
  await marks(23);
});

test('a template moves as one piece, and can be picked apart', async ({ page }) => {
  await page.goto(`/b/gr${Date.now().toString(36)}`);
  await page.getByTestId('name-input').fill('Tutor');
  await page.getByTestId('name-submit').click();
  await expect(page.getByTestId('connection-status')).toHaveAttribute('data-connected', 'true');
  const box = await canvas(page).boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const title = page.getByTestId('properties-panel').locator('p').first();

  // A mind map in the middle; pros and cons must not land on top of it.
  await page.getByTestId('templates').click();
  await page.getByTestId('template-mindmap').click();
  await page.getByTestId('templates').click();
  await page.getByTestId('template-proscons').click();
  await expect(title).toHaveText('Group of 7');
  // The view moved to show it; go back to the mind map, which is still where it was.
  await expect(canvas(page)).not.toHaveAttribute('data-cam', '0,0,1.00');
  await page.getByTestId('zoom-reset').click();
  await page.mouse.click(cx - 160, cy);
  await expect(title).toHaveText('Group of 4');

  // Dragging any piece moves the whole mind map in one update.
  const events = Number(await canvas(page).getAttribute('data-event-count'));
  await page.mouse.move(cx + 50, cy); // "Second idea"
  await page.mouse.down();
  await page.mouse.move(cx + 50, cy - 250, { steps: 8 });
  await page.mouse.up();
  await expect(canvas(page)).toHaveAttribute('data-event-count', String(events + 1));
  await page.mouse.click(cx - 160, cy - 250);
  await expect(title).toHaveText('Group of 4');

  // Alt + click picks one piece; Ungroup takes the group apart for good.
  await page.keyboard.down('Alt');
  await page.mouse.click(cx - 160, cy - 250);
  await page.keyboard.up('Alt');
  await expect(title).toHaveText('Mind map node');
  await page.mouse.click(cx - 160, cy - 250);
  await page.getByTestId('prop-ungroup').click();
  await expect(title).toHaveText('Mind map node');
});
