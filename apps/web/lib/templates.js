import { randomId } from '@chalkline/shared';

/**
 * Starter layouts a tutor can drop onto the board. Each one is a list of ordinary
 * board events, so templates sync, undo and replay like anything drawn by hand.
 */
export const TEMPLATES = [
  { id: 'mindmap', label: 'Mind map', hint: 'A centre idea with three branches' },
  { id: 'flowchart', label: 'Flowchart', hint: 'Start, a step, a decision and two outcomes' },
  { id: 'proscons', label: 'Pros and cons', hint: 'Two columns of sticky notes' },
];

/**
 * @param {string} kind  one of TEMPLATES[].id
 * @param {number[]} c  board point to centre the template on
 * @param {string} author
 * @param {number} ts
 * @returns {import('@chalkline/shared').BoardEvent[]}
 */
export function buildTemplate(kind, c, author, ts) {
  let t = ts;
  const ev = (fields) => ({ id: randomId(), author, ts: t++, width: 2, duration: 0, ...fields });
  const [cx, cy] = c;

  if (kind === 'mindmap') {
    const root = ev({
      tool: 'node',
      color: '#4f46e5',
      points: [[cx - 160, cy]],
      text: 'Central idea',
    });
    const branch = (text, color) =>
      ev({ tool: 'node', color, parent: root.id, points: [[cx, cy]], text });
    return [
      root,
      branch('First idea', '#2e86ab'),
      branch('Second idea', '#3bb273'),
      branch('Third idea', '#f29e4c'),
    ];
  }

  if (kind === 'flowchart') {
    const ink = '#1f1f1f';
    const box = (tool, x, y, w, h, text) =>
      ev({
        tool,
        color: ink,
        points: [
          [x - w / 2, y - h / 2],
          [x + w / 2, y + h / 2],
        ],
        text,
      });
    const start = box('ellipse', cx, cy - 210, 160, 64, 'Start');
    const step = box('rect', cx, cy - 90, 200, 70, 'Do the first step');
    const decide = box('diamond', cx, cy + 50, 200, 110, 'Did it work?');
    const yes = box('rect', cx - 200, cy + 200, 160, 64, 'Yes: next topic');
    const no = box('rect', cx + 200, cy + 200, 160, 64, 'No: try again');
    const link = (from, to) =>
      ev({
        tool: 'arrow',
        color: ink,
        points: [
          [cx, cy],
          [cx, cy],
        ],
        from: from.id,
        to: to.id,
      });
    return [
      start,
      step,
      decide,
      yes,
      no,
      link(start, step),
      link(step, decide),
      link(decide, yes),
      link(decide, no),
    ];
  }

  if (kind === 'proscons') {
    const heading = (x, text, color) =>
      ev({ tool: 'text', color, width: 8, points: [[x, cy - 200]], text });
    const note = (x, y, text, color) => ev({ tool: 'sticky', color, points: [[x, y]], text });
    return [
      heading(cx - 250, 'Pros', '#3bb273'),
      heading(cx + 30, 'Cons', '#e84855'),
      ev({
        tool: 'line',
        color: '#a8a29e',
        points: [
          [cx, cy - 210],
          [cx, cy + 230],
        ],
      }),
      note(cx - 250, cy - 130, 'Write a pro here', '#3bb273'),
      note(cx - 250, cy + 70, 'Another pro', '#3bb273'),
      note(cx + 30, cy - 130, 'Write a con here', '#e84855'),
      note(cx + 30, cy + 70, 'Another con', '#e84855'),
    ];
  }
  return [];
}
