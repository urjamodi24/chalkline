/**
 * Board templates. A board template's content names a layout in lib/templates.js, which
 * builds it as ordinary board events, the same way the board's Templates menu does.
 */
export const brainstorm = {
  id: 'project-brainstorm',
  kind: 'board',
  title: 'Project Brainstorming',
  subject: 'Planning',
  level: 'Any',
  description: 'Four columns for goals, ideas, risks and next steps. Fill it in together live.',
  content: { board: 'brainstorm' },
  howItsMade: [
    { target: 'text', text: 'Column headings are text, drawn large so they read from far away.' },
    {
      target: 'sticky',
      text: 'Each column starts with one sticky note in its own colour. Add more with the sticky note tool and they keep that colour if you pick it.',
    },
    {
      target: null,
      text: 'Every piece shares one group, so the whole layout selects and moves as one. Ungroup it to move notes on their own.',
    },
  ],
};

export const lessonPlan = {
  id: 'lesson-plan',
  kind: 'board',
  title: 'Lesson Plan: Week View',
  subject: 'Planning',
  level: 'Any',
  description: 'Monday to Friday columns with a sticky note for each day’s topic.',
  content: { board: 'lessonplan' },
  howItsMade: [
    { target: 'rect', text: 'Each day is a light grey box, so the columns stay lined up.' },
    {
      target: 'sticky',
      text: "One sticky note per day holds that day's topic. Add more below it.",
    },
  ],
};

export const mindmap = {
  id: 'mind-map',
  kind: 'board',
  title: 'Mind Map',
  subject: 'Planning',
  level: 'Any',
  description: 'A centre idea with three branches. Add branches and they arrange themselves.',
  content: { board: 'mindmap' },
  howItsMade: [
    {
      target: 'node',
      text: 'Mind map nodes remember which node they branch from, so Chalkline lays them out and draws the lines for you.',
    },
  ],
};

export const flowchart = {
  id: 'flowchart',
  kind: 'board',
  title: 'Flowchart',
  subject: 'Planning',
  level: 'Any',
  description: 'A start, a step, a decision and two outcomes, joined by arrows.',
  content: { board: 'flowchart' },
  howItsMade: [
    {
      target: 'diamond',
      text: 'The diamond is the decision. Each way out of it is a separate arrow.',
    },
    {
      target: 'arrow',
      text: 'Arrows are attached to the shapes at both ends, so they follow when you move a shape.',
    },
  ],
};

export const prosCons = {
  id: 'pros-cons',
  kind: 'board',
  title: 'Pros and Cons',
  subject: 'Planning',
  level: 'Any',
  description: 'Two columns of sticky notes with a line down the middle.',
  content: { board: 'proscons' },
  howItsMade: [
    { target: 'line', text: 'A plain line splits the board into two columns.' },
    {
      target: 'sticky',
      text: 'Pros are green and cons are red, so the balance shows at a glance.',
    },
  ],
};
