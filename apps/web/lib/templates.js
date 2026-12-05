import { boardAt, bounds, randomId } from '@chalkline/shared';

/**
 * Starter layouts a tutor can drop onto the board. Each one is a list of ordinary
 * board events, so templates sync, undo and replay like anything drawn by hand.
 */
export const TEMPLATES = [
  { id: 'mindmap', label: 'Mind map', hint: 'A centre idea with three branches' },
  { id: 'flowchart', label: 'Flowchart', hint: 'Start, a step, a decision and two outcomes' },
  { id: 'proscons', label: 'Pros and cons', hint: 'Two columns of sticky notes' },
  { id: 'brainstorm', label: 'Brainstorm', hint: 'Goals, ideas, risks and next steps' },
  { id: 'lessonplan', label: 'Lesson plan', hint: 'Monday to Friday, one column a day' },
];

/**
 * @param {string} kind  one of TEMPLATES[].id
 * @param {number[]} c  board point to centre the template on
 * @param {string} author
 * @param {number} ts
 * @param {string} [group]  shared by every piece, so the template selects and moves as one
 * @returns {import('@chalkline/shared').BoardEvent[]}
 */
export function buildTemplate(kind, c, author, ts, group = randomId()) {
  let t = ts;
  const ev = (fields) => ({
    id: randomId(),
    author,
    ts: t++,
    width: 2,
    duration: 0,
    group,
    ...fields,
  });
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

  if (kind === 'brainstorm') {
    const columns = [
      ['Goals', 'What does success look like?', '#4f46e5'],
      ['Ideas', 'Any idea, big or small', '#f29e4c'],
      ['Risks', 'What could go wrong?', '#e84855'],
      ['Next steps', 'Who does what, by when', '#3bb273'],
    ];
    const events = [
      ev({
        tool: 'text',
        color: '#1f1f1f',
        width: 12,
        points: [[cx - 480, cy - 330]],
        text: 'Project name',
      }),
    ];
    columns.forEach(([heading, prompt, color], i) => {
      const x = cx - 480 + i * 240;
      events.push(
        ev({ tool: 'text', color, width: 8, points: [[x, cy - 210]], text: heading }),
        ev({ tool: 'sticky', color, points: [[x, cy - 140]], text: prompt }),
      );
    });
    return events;
  }

  if (kind === 'lessonplan') {
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
    const events = [];
    days.forEach((day, i) => {
      const x = cx - 560 + i * 230;
      events.push(
        ev({
          tool: 'rect',
          color: '#d6d3d1',
          points: [
            [x - 15, cy - 240],
            [x + 195, cy + 220],
          ],
        }),
        ev({ tool: 'text', color: '#4f46e5', width: 6, points: [[x, cy - 220]], text: day }),
        ev({ tool: 'sticky', color: '#f29e4c', points: [[x, cy - 150]], text: 'Topic' }),
      );
    });
    return events;
  }
  return [];
}

const MARGIN = 60; // empty space kept around a new template
const STEP = 120; // how far apart the spots tried for it are

/** The box around a list of marks. */
function unionBox(marks) {
  let x1 = Infinity;
  let y1 = Infinity;
  let x2 = -Infinity;
  let y2 = -Infinity;
  for (const m of marks) {
    const b = bounds(m);
    x1 = Math.min(x1, b.x);
    y1 = Math.min(y1, b.y);
    x2 = Math.max(x2, b.x + b.width);
    y2 = Math.max(y2, b.y + b.height);
  }
  return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
}

const overlaps = (a, b, gap) =>
  a.x < b.x + b.width + gap &&
  b.x < a.x + a.width + gap &&
  a.y < b.y + b.height + gap &&
  b.y < a.y + a.height + gap;

/**
 * Builds a template at the free spot nearest the given centre, so it never lands on top of
 * what is already on the board.
 * @param {string} kind
 * @param {number[]} c  where the tutor is looking
 * @param {import('@chalkline/shared').DrawEvent[]} marks  what is on the board now
 * @param {string} author
 * @param {number} ts
 * @returns {{ events: import('@chalkline/shared').BoardEvent[], box: { x: number, y: number, width: number, height: number } }}
 */
export function placeTemplate(kind, c, marks, author, ts) {
  const group = randomId();
  const box = unionBox(boardAt(buildTemplate(kind, c, author, ts, group)));
  const taken = marks.map(bounds);
  const free = (dx, dy) => {
    const moved = { ...box, x: box.x + dx, y: box.y + dy };
    return !taken.some((b) => overlaps(moved, b, MARGIN));
  };
  // Try rings of spots further and further out, nearest first.
  for (let ring = 0; ring <= 40; ring++) {
    const spots = [];
    for (let i = -ring; i <= ring; i++) {
      for (let j = -ring; j <= ring; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) === ring) spots.push([i * STEP, j * STEP]);
      }
    }
    spots.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    const spot = spots.find(([dx, dy]) => free(dx, dy));
    if (spot) {
      const [dx, dy] = spot;
      return {
        events: buildTemplate(kind, [c[0] + dx, c[1] + dy], author, ts, group),
        box: { ...box, x: box.x + dx, y: box.y + dy },
      };
    }
  }
  return { events: buildTemplate(kind, c, author, ts, group), box };
}
