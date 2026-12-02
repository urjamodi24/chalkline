import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { boardAt } from './replay.js';
import { edgePoint } from './diagram.js';
import { bounds } from './geometry.js';

let clock = 0;
const base = (id, extra) => ({
  id,
  author: 'u',
  ts: (clock += 10),
  color: '#000',
  width: 2,
  ...extra,
});
const rect = (id, a, b) => base(id, { tool: 'rect', points: [a, b] });
const arrow = (id, a, b, extra = {}) => base(id, { tool: 'arrow', points: [a, b], ...extra });
const node = (id, text, extra = {}) => base(id, { tool: 'node', points: [[0, 0]], text, ...extra });
const move = (id, target, dx, dy) => ({
  id,
  author: 'u',
  ts: (clock += 10),
  tool: 'update',
  targets: [target],
  props: { move: [dx, dy] },
});
const erase = (id, target) => ({
  id,
  author: 'u',
  ts: (clock += 10),
  tool: 'eraser',
  targets: [target],
});
const find = (marks, id) => marks.find((m) => m.id === id);

describe('edgePoint', () => {
  it('meets the side of the box facing the point', () => {
    const box = { x: 0, y: 0, width: 100, height: 50 };
    assert.deepEqual(edgePoint(box, [300, 25], 0), [100, 25]);
    assert.deepEqual(edgePoint(box, [50, -200], 0), [50, 0]);
  });
});

describe('attached arrows', () => {
  it('follow a shape when it moves', () => {
    const events = [
      rect('r1', [0, 0], [100, 100]),
      rect('r2', [300, 0], [400, 100]),
      arrow('a', [50, 50], [350, 50], { from: 'r1', to: 'r2' }),
    ];
    const before = find(boardAt(events), 'a');
    assert.ok(Math.abs(before.points[0][0] - 107) < 1e-9, 'starts at the right edge of r1');
    assert.ok(Math.abs(before.points[1][0] - 293) < 1e-9, 'ends at the left edge of r2');

    events.push(move('m', 'r2', 0, 300));
    const after = find(boardAt(events), 'a');
    assert.ok(after.points[1][1] > 250, 'end follows r2 downwards');
  });

  it('keep the drawn end when the attached shape is erased', () => {
    const events = [
      rect('r1', [0, 0], [100, 100]),
      arrow('a', [50, 50], [350, 50], { from: 'r1' }),
      erase('e', 'r1'),
    ];
    assert.deepEqual(find(boardAt(events), 'a').points, [
      [50, 50],
      [350, 50],
    ]);
  });
});

describe('mind map layout', () => {
  const map = () => [
    node('root', 'Germany', { points: [[500, 300]] }),
    node('c1', 'Cities', { parent: 'root' }),
    node('c2', 'Food', { parent: 'root' }),
    node('g1', 'Berlin', { parent: 'c1' }),
  ];

  it('puts children to the right of their parent, stacked in creation order', () => {
    const marks = boardAt(map());
    const root = bounds(find(marks, 'root'));
    const c1 = find(marks, 'c1').points[0];
    const c2 = find(marks, 'c2').points[0];
    const g1 = find(marks, 'g1').points[0];
    assert.ok(c1[0] > root.x + root.width, 'child is right of root');
    assert.ok(c1[1] < c2[1], 'first child is above second');
    assert.ok(g1[0] > c1[0], 'grandchild is right of child');
    assert.equal(c1[0], c2[0], 'siblings line up');
  });

  it('moves the whole map when the centre node moves', () => {
    const events = map();
    const before = find(boardAt(events), 'g1').points[0];
    events.push(move('m', 'root', 40, -20));
    const after = find(boardAt(events), 'g1').points[0];
    assert.deepEqual(after, [before[0] + 40, before[1] - 20]);
  });

  it('removes a branch when its node is erased', () => {
    const events = [...map(), erase('e', 'c1')];
    const ids = boardAt(events).map((m) => m.id);
    assert.deepEqual(ids.sort(), ['c2', 'root']);
  });
});
