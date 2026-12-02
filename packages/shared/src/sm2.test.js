import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DAY, MINUTE, dueQueue, newCardState, nextEase, previewLabel, review } from './sm2.js';

const NOW = Date.UTC(2026, 11, 1, 9, 0, 0);

describe('review', () => {
  it('brings an "Again" card back in a minute, in the same session', () => {
    const s = review(newCardState(), 'again', NOW);
    assert.equal(s.due, NOW + MINUTE);
    assert.equal(s.reps, 0);
    assert.equal(s.lapses, 1);
  });

  it('moves an "Easy" card days out', () => {
    const s = review(newCardState(), 'easy', NOW);
    assert.equal(s.interval, 4);
    assert.equal(s.due, NOW + 4 * DAY);
  });

  it('follows the SM-2 steps of 1 day, 6 days, then interval times ease', () => {
    let s = review(newCardState(), 'good', NOW);
    assert.equal(s.interval, 1);
    s = review(s, 'good', NOW);
    assert.equal(s.interval, 6);
    s = review(s, 'good', NOW);
    assert.equal(s.interval, Math.round(6 * s.ease));
    assert.equal(s.interval, 15);
  });

  it('gives longer gaps for easier grades', () => {
    const start = { reps: 3, ease: 2.5, interval: 10, due: NOW, lapses: 0 };
    const hard = review(start, 'hard', NOW).interval;
    const good = review(start, 'good', NOW).interval;
    const easy = review(start, 'easy', NOW).interval;
    assert.ok(hard < good && good < easy, `${hard} < ${good} < ${easy}`);
  });

  it('resets the streak when a learned card is forgotten', () => {
    const learned = { reps: 4, ease: 2.6, interval: 30, due: NOW, lapses: 0 };
    const s = review(learned, 'again', NOW);
    assert.equal(s.reps, 0);
    assert.equal(s.interval, 0);
    assert.equal(review(s, 'good', NOW).interval, 1);
  });

  it('rejects an unknown grade', () => {
    assert.throws(() => review(newCardState(), 'perfect', NOW));
  });
});

describe('nextEase', () => {
  it('matches the SM-2 formula and never drops below 1.3', () => {
    assert.equal(nextEase(2.5, 5), 2.6);
    assert.equal(nextEase(2.5, 4), 2.5);
    assert.equal(nextEase(2.5, 3), 2.36);
    assert.equal(nextEase(1.3, 1), 1.3);
  });
});

describe('previewLabel', () => {
  it('describes when each button would bring the card back', () => {
    const s = newCardState();
    assert.equal(previewLabel(s, 'again'), '1 min');
    assert.equal(previewLabel(s, 'good'), '1 d');
    assert.equal(previewLabel(s, 'easy'), '4 d');
  });
});

describe('dueQueue', () => {
  const cards = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];

  it('shows overdue cards first, then new ones, and skips cards not yet due', () => {
    const progress = {
      a: { ...newCardState(), due: NOW + DAY },
      b: { ...newCardState(), due: NOW - DAY },
      c: { ...newCardState(), due: NOW - 2 * DAY },
    };
    assert.deepEqual(dueQueue(cards, progress, NOW), ['c', 'b', 'd']);
  });

  it('limits how many new cards a session starts', () => {
    assert.deepEqual(dueQueue(cards, {}, NOW, 2), ['a', 'b']);
  });
});
