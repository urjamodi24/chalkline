import { test, expect } from '@playwright/test';

/** Opens a board as a named guest and waits until it is connected. */
async function join(browser, room, name) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`/b/${room}`);
  await page.getByTestId('name-input').fill(name);
  await page.getByTestId('name-submit').click();
  await expect(page.getByTestId('connection-status')).toHaveAttribute('data-connected', 'true');
  return page;
}

/** Drags across the canvas from one point to another in small steps. */
async function drag(page, from, to, steps = 12) {
  await page.mouse.move(from[0], from[1]);
  await page.mouse.down();
  await page.mouse.move(to[0], to[1], { steps });
  await page.mouse.up();
}

const marks = (page) => page.getByTestId('board-canvas').getAttribute('data-mark-count');

test('two people share one board with live cursors, undo, eraser and replay', async ({
  browser,
}) => {
  const room = `e2e${Date.now().toString(36)}`;
  const alice = await join(browser, room, 'Alice');
  const bob = await join(browser, room, 'Bob');

  // Alice draws a pen stroke; Bob sees it.
  await drag(alice, [200, 200], [400, 260]);
  await expect.poll(() => marks(bob)).toBe('1');

  // Bob draws a rectangle; Alice sees it.
  await bob.getByTestId('tool-shapes').click();
  await bob.getByTestId('tool-rect').click();
  await drag(bob, [500, 200], [650, 320]);
  await expect.poll(() => marks(alice)).toBe('2');

  // Bob sees Alice's named cursor.
  await alice.mouse.move(300, 400);
  await expect(bob.getByTestId('peer-cursor')).toContainText('Alice');

  // Alice adds text.
  await alice.getByTestId('tool-text').click();
  await alice.mouse.click(200, 450);
  await alice.getByTestId('text-input').fill('Hallo');
  await alice.getByTestId('text-input').press('Enter');
  await expect.poll(() => marks(bob)).toBe('3');

  // Undo only removes Alice's own last mark, redo brings it back.
  await alice.getByTestId('undo').click();
  await expect.poll(() => marks(bob)).toBe('2');
  await alice.getByTestId('redo').click();
  await expect.poll(() => marks(bob)).toBe('3');

  // Bob erases Alice's pen stroke.
  await bob.getByTestId('tool-eraser').click();
  await drag(bob, [300, 180], [300, 280]);
  await expect.poll(() => marks(alice)).toBe('2');

  // Bob selects his rectangle, recolours it and moves it; Alice sees the move.
  await bob.getByTestId('tool-select').click();
  await bob.mouse.click(650, 260);
  await expect(bob.getByTestId('properties-panel')).toBeVisible();
  await bob.getByTestId('prop-color-4f46e5').click();
  await drag(bob, [650, 260], [750, 360]);
  await expect
    .poll(() => alice.getByTestId('board-canvas').getAttribute('data-event-count'))
    .toBe('6');

  // Scrolling moves the view in x and y without changing the board.
  await alice.mouse.move(640, 400);
  await alice.mouse.wheel(120, 80);
  await expect(alice.getByTestId('board-canvas')).toHaveAttribute('data-cam', '120,80,1.00');
  await expect.poll(() => marks(alice)).toBe('2');

  // A refresh keeps the board.
  await alice.reload();
  await expect(alice.getByTestId('connection-status')).toHaveAttribute('data-connected', 'true');
  await expect.poll(() => marks(alice)).toBe('2');

  // Replay opens, plays and can be scrubbed.
  await alice.getByTestId('replay-toggle').click();
  await expect(alice.getByTestId('replay-bar')).toBeVisible();
  const scrubber = alice.getByTestId('replay-scrubber');
  const min = await scrubber.getAttribute('min');
  await scrubber.fill(min);
  await expect(scrubber).toHaveValue(min);
  await alice.getByTestId('replay-exit').click();
  await expect(alice.getByTestId('tool-pen')).toBeVisible();
});
