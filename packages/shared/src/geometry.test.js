import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { distanceToSegment, hitTest } from './geometry.js';

const mark = (tool, points, extra = {}) => ({
  id: 'm',
  author: 'u',
  ts: 0,
  tool,
  points,
  color: '#000',
  width: 2,
  duration: 0,
  ...extra,
});

describe('distanceToSegment', () => {
  it('measures to the nearest point on the segment', () => {
    assert.equal(distanceToSegment([5, 5], [0, 0], [10, 0]), 5);
    assert.equal(distanceToSegment([-3, 4], [0, 0], [10, 0]), 5);
  });
});

describe('hitTest', () => {
  it('hits a rectangle on its edge but not in its empty middle', () => {
    const rect = mark('rect', [
      [0, 0],
      [100, 100],
    ]);
    assert.equal(hitTest(rect, [100, 50], 4), true);
    assert.equal(hitTest(rect, [50, 50], 4), false);
  });

  it('hits text anywhere inside its box', () => {
    const text = mark('text', [[10, 10]], { text: 'hello' });
    assert.equal(hitTest(text, [20, 20], 2), true);
    assert.equal(hitTest(text, [500, 500], 2), false);
  });

  it('hits a pen stroke near its line', () => {
    const pen = mark('pen', [
      [0, 0],
      [50, 0],
    ]);
    assert.equal(hitTest(pen, [25, 3], 4), true);
    assert.equal(hitTest(pen, [25, 30], 4), false);
  });
});
