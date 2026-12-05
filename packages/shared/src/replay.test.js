import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { boardAt, compressGaps, sortEvents, timelineBounds } from './replay.js';
import { isValidEvent, parseEvent } from './events.js';

const pen = (id, ts, extra = {}) => ({
  id,
  author: 'u1',
  tool: 'pen',
  ts,
  points: [
    [0, 0, 0.5],
    [10, 0, 0.5],
    [20, 0, 0.5],
    [30, 0, 0.5],
  ],
  color: '#000',
  width: 4,
  duration: 0,
  ...extra,
});
const erase = (id, ts, targets) => ({ id, author: 'u1', tool: 'eraser', ts, targets });

describe('sortEvents', () => {
  it('orders by timestamp, then by id for ties', () => {
    const sorted = sortEvents([pen('b', 5), pen('a', 5), pen('c', 1)]);
    assert.deepEqual(
      sorted.map((e) => e.id),
      ['c', 'a', 'b'],
    );
  });

  it('gives the same order whatever order events arrive in', () => {
    const events = [pen('x', 3), pen('y', 1), erase('z', 2, ['y'])];
    const a = sortEvents(events).map((e) => e.id);
    const b = sortEvents([...events].reverse()).map((e) => e.id);
    assert.deepEqual(a, b);
  });
});

describe('boardAt', () => {
  it('shows only events that happened by time t', () => {
    const events = [pen('a', 10), pen('b', 20), pen('c', 30)];
    assert.deepEqual(boardAt(events, 5), []);
    assert.deepEqual(
      boardAt(events, 20).map((s) => s.id),
      ['a', 'b'],
    );
    assert.deepEqual(
      boardAt(events).map((s) => s.id),
      ['a', 'b', 'c'],
    );
  });

  it('applies erases at the moment they happened', () => {
    const events = [pen('a', 10), erase('e', 20, ['a']), pen('b', 30)];
    assert.deepEqual(
      boardAt(events, 15).map((s) => s.id),
      ['a'],
    );
    assert.deepEqual(
      boardAt(events, 25).map((s) => s.id),
      [],
    );
    assert.deepEqual(
      boardAt(events).map((s) => s.id),
      ['b'],
    );
  });

  it('draws a pen stroke partway through while it was being drawn', () => {
    const events = [pen('a', 100, { duration: 100 })];
    assert.equal(boardAt(events, 150)[0].points.length, 2);
    assert.equal(boardAt(events, 200)[0].points.length, 4);
  });
});

describe('compressGaps', () => {
  it('cuts long pauses down to maxGap and keeps short ones', () => {
    const events = [pen('a', 0), pen('b', 500), pen('c', 60_500)];
    const out = compressGaps(events, 1000);
    assert.deepEqual(
      out.map((e) => e.ts),
      [0, 500, 1500],
    );
  });

  it('measures gaps from when the previous stroke ended', () => {
    const events = [pen('a', 0, { duration: 3000 }), pen('b', 10_000)];
    const out = compressGaps(events, 1000);
    assert.equal(out[1].ts, 4000);
  });
});

describe('timelineBounds', () => {
  it('runs from the first start to the last end', () => {
    assert.deepEqual(timelineBounds([pen('a', 10, { duration: 50 }), pen('b', 20)]), {
      start: 10,
      end: 60,
    });
    assert.deepEqual(timelineBounds([]), { start: 0, end: 0 });
  });
});

describe('event schema', () => {
  it('accepts good events and fills in the duration', () => {
    const { duration, ...noDuration } = pen('a', 1);
    assert.equal(duration, 0);
    assert.equal(parseEvent(noDuration).duration, 0);
    assert.equal(isValidEvent(erase('e', 2, ['a'])), true);
  });

  it('rejects malformed events', () => {
    assert.equal(isValidEvent({ id: 'a', tool: 'pen' }), false);
    assert.equal(isValidEvent(erase('e', 2, [])), false);
    assert.equal(isValidEvent({ ...pen('a', 1), tool: 'laser' }), false);
  });
});

describe('updates', () => {
  const update = (id, ts, targets, props) => ({
    id,
    author: 'u1',
    tool: 'update',
    ts,
    targets,
    props,
  });

  it('moves and restyles a mark from the moment of the update', () => {
    const events = [pen('a', 10), update('u', 20, ['a'], { move: [5, 7], color: '#f00' })];
    assert.equal(boardAt(events, 15)[0].points[0][0], 0);
    const moved = boardAt(events)[0];
    assert.deepEqual(moved.points[0], [5, 7, 0.5]);
    assert.equal(moved.color, '#f00');
  });

  it('orders marks by layer, keeping drawing order within a layer', () => {
    const events = [pen('a', 10), pen('b', 20), pen('c', 30), update('u', 40, ['c'], { z: -1 })];
    assert.deepEqual(
      boardAt(events).map((s) => s.id),
      ['c', 'a', 'b'],
    );
  });

  it('keeps a group id, and an empty group in an update ungroups', () => {
    const events = [pen('a', 10, { group: 'g1' }), pen('b', 20, { group: 'g1' })];
    assert.equal(isValidEvent(events[0]), true);
    assert.deepEqual(
      boardAt(events).map((s) => s.group),
      ['g1', 'g1'],
    );
    const ungrouped = boardAt([...events, update('u', 30, ['a', 'b'], { group: '' })]);
    assert.deepEqual(
      ungrouped.map((s) => 'group' in s),
      [false, false],
    );
  });

  it('ignores updates to erased marks', () => {
    const events = [pen('a', 10), erase('e', 20, ['a']), update('u', 30, ['a'], { width: 9 })];
    assert.deepEqual(boardAt(events), []);
  });

  it('rejects an update that changes nothing', () => {
    assert.equal(isValidEvent(update('u', 1, ['a'], {})), false);
    assert.equal(isValidEvent(update('u', 1, ['a'], { opacity: 0.5 })), true);
  });
});
