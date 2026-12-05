import spanishVerbs from './spanish-verbs.js';
import worldCapitals from './world-capitals.js';
import fractionsCheck from './fractions-check.js';
import biologyCell from './biology-cell.js';
import timesTables from './times-tables.js';
import historyDates from './history-dates.js';
import { brainstorm, lessonPlan, mindmap, flowchart, prosCons } from './boards.js';

/**
 * Ready-made quizzes, decks and boards for the template gallery (/templates).
 *
 * Each template:
 * - id, kind ('quiz' | 'deck' | 'board'), title, subject, level, description
 * - content:
 *   - quiz:  { settings: { ignoreCase, ignoreAccents }, questions: Question[] }
 *   - deck:  { cards: { id, front, back }[] }
 *   - board: { board: a layout name from lib/templates.js }
 * - howItsMade: notes shown in "See how it's made". `target` is a question id, a card id,
 *   a board tool name (e.g. 'sticky'), or null for a note about the whole template.
 *
 * Ids inside a template only need to be unique within it: copies get new ids.
 */
export const GALLERY = [
  spanishVerbs,
  worldCapitals,
  fractionsCheck,
  biologyCell,
  timesTables,
  historyDates,
  brainstorm,
  lessonPlan,
  mindmap,
  flowchart,
  prosCons,
];

export const KIND_LABELS = { quiz: 'Quiz', deck: 'Flashcards', board: 'Board' };

/** @param {string} id */
export function getTemplate(id) {
  return GALLERY.find((t) => t.id === id) || null;
}

/** "7 questions", "10 cards", or null for boards. */
export function templateSize(t) {
  if (t.kind === 'quiz') return `${t.content.questions.length} questions`;
  if (t.kind === 'deck') return `${t.content.cards.length} cards`;
  return null;
}
