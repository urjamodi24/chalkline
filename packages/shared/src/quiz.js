import { z } from 'zod';
import { isImage } from './images.js';

/**
 * Quiz questions and auto-grading. Pure functions, shared by the quiz builder,
 * homework, live quizzes and the deck games.
 *
 * Question types:
 * - mcq:   pick one option          answer = index of the right option
 * - truefalse                       answer = true | false
 * - gap:   type the missing words   answer = text, plus optional other accepted answers
 * - match: pair left items with right items; the right order is the order they were written
 * - multi: pick every right option   answers = indexes of the right options
 * - order: put items in order        items = the items in the right order
 * - number: type a number            answer = the number, tolerance = how far off still counts
 */

export const QUESTION_TYPES = /** @type {const} */ ([
  'mcq',
  'truefalse',
  'gap',
  'match',
  'multi',
  'order',
  'number',
]);

/** A picture on a question or an option (see images.js). */
export const imageSchema = z.custom((v) => isImage(v), 'not a usable picture');

/** Option text, or { text, image } once the option has a picture. */
const option = z.union([
  z.string().max(200),
  z.object({ text: z.string().max(200), image: imageSchema.optional() }),
]);

const base = {
  id: z.string().min(1),
  prompt: z.string().max(500),
  /** Optional picture shown with the question. */
  image: imageSchema.optional(),
};

export const questionSchema = z.discriminatedUnion('type', [
  z.object({
    ...base,
    type: z.literal('mcq'),
    options: z.array(option).min(2).max(6),
    answer: z.number().int().min(0),
  }),
  z.object({ ...base, type: z.literal('truefalse'), answer: z.boolean() }),
  z.object({
    ...base,
    type: z.literal('gap'),
    answer: z.string().min(1).max(200),
    alternatives: z.array(z.string().max(200)).default([]),
  }),
  z.object({
    ...base,
    type: z.literal('match'),
    pairs: z
      .array(z.tuple([z.string().max(200), z.string().max(200)]))
      .min(2)
      .max(8),
  }),
  z.object({
    ...base,
    type: z.literal('multi'),
    options: z.array(option).min(2).max(8),
    answers: z.array(z.number().int().min(0)).min(1),
  }),
  z.object({
    ...base,
    type: z.literal('order'),
    items: z.array(z.string().min(1).max(200)).min(2).max(8),
  }),
  z.object({
    ...base,
    type: z.literal('number'),
    answer: z.number(),
    tolerance: z.number().min(0).default(0),
  }),
]);

/** @typedef {z.infer<typeof questionSchema>} Question */

/** True when a question is complete enough to be asked. */
export function isValidQuestion(q) {
  if (!questionSchema.safeParse(q).success) return false;
  if (q.type === 'mcq') return q.answer < q.options.length;
  if (q.type === 'multi') {
    return (
      new Set(q.answers).size === q.answers.length && q.answers.every((a) => a < q.options.length)
    );
  }
  // Students answer with the items' text, so each item must be different.
  if (q.type === 'order') return new Set(q.items.map((t) => normalize(t))).size === q.items.length;
  return true;
}

/**
 * Reads a typed number, accepting a decimal comma ("2,5"). NaN when it is not a number.
 * @param {any} value
 */
export function readNumber(value) {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string' || !value.trim()) return NaN;
  return Number(value.trim().replace(',', '.'));
}

/**
 * Makes typed answers comparable: trims, squashes spaces, and optionally ignores
 * upper/lower case and accents (so "Muenchen", "münchen" and "Munchen" can match).
 * @param {string} text
 * @param {{ ignoreCase?: boolean, ignoreAccents?: boolean }} [opts]
 */
export function normalize(text, { ignoreCase = true, ignoreAccents = false } = {}) {
  let s = String(text ?? '')
    .trim()
    .replace(/\s+/g, ' ');
  if (ignoreAccents) {
    s = s.replace(/ß/g, 'ss').normalize('NFD').replace(/[̀-ͯ]/g, '');
  }
  return ignoreCase ? s.toLocaleLowerCase() : s;
}

/**
 * Grades one response.
 * - mcq: response is the chosen index
 * - truefalse: response is true or false
 * - gap: response is the typed text
 * - match: response maps each left index to the chosen right index, e.g. { 0: 2, 1: 0, 2: 1 };
 *   each correct pair earns part of the point
 * - multi: response is the chosen indexes; each right pick earns part of the point and each
 *   wrong pick takes part away (never below 0)
 * - order: response is the items' text in the chosen order; part of the point per item in place
 * - number: response is the number (or typed text); right within the tolerance
 * @param {Question} q
 * @param {any} response
 * @param {{ ignoreCase?: boolean, ignoreAccents?: boolean }} [opts]
 * @returns {{ correct: boolean, score: number }} score is 0 to 1
 */
export function gradeQuestion(q, response, opts = {}) {
  if (response === undefined || response === null) return { correct: false, score: 0 };
  switch (q.type) {
    case 'mcq':
    case 'truefalse': {
      const correct = response === q.answer;
      return { correct, score: correct ? 1 : 0 };
    }
    case 'gap': {
      const given = normalize(response, opts);
      const correct =
        given.length > 0 &&
        [q.answer, ...(q.alternatives || [])].some((a) => normalize(a, opts) === given);
      return { correct, score: correct ? 1 : 0 };
    }
    case 'match': {
      const right = q.pairs.filter((_, i) => Number(response[i]) === i).length;
      return { correct: right === q.pairs.length, score: right / q.pairs.length };
    }
    case 'multi':
      return gradeMulti(q, response);
    case 'order':
      return gradeOrder(q, response, opts);
    case 'number': {
      const given = readNumber(response);
      const correct =
        Number.isFinite(given) && Math.abs(given - q.answer) <= (q.tolerance || 0) + 1e-9;
      return { correct, score: correct ? 1 : 0 };
    }
    default:
      return { correct: false, score: 0 };
  }
}

function gradeMulti(q, response) {
  if (!Array.isArray(response)) return { correct: false, score: 0 };
  const picked = new Set(response);
  const right = q.answers.filter((a) => picked.has(a)).length;
  const wrong = [...picked].filter((p) => !q.answers.includes(p)).length;
  const correct = right === q.answers.length && wrong === 0;
  return { correct, score: Math.max(0, (right - wrong) / q.answers.length) };
}

function gradeOrder(q, response, opts) {
  if (!Array.isArray(response)) return { correct: false, score: 0 };
  const inPlace = q.items.filter(
    (item, i) => normalize(response[i], opts) === normalize(item, opts),
  ).length;
  return { correct: inPlace === q.items.length, score: inPlace / q.items.length };
}

/**
 * Grades a whole quiz.
 * @param {Question[]} questions
 * @param {Record<string, any>} responses  by question id
 * @param {{ ignoreCase?: boolean, ignoreAccents?: boolean }} [opts]
 * @returns {{ score: number, total: number, percent: number, results: Record<string, { correct: boolean, score: number }> }}
 */
export function gradeQuiz(questions, responses, opts = {}) {
  const results = {};
  let score = 0;
  for (const q of questions) {
    const r = gradeQuestion(q, responses?.[q.id], opts);
    results[q.id] = r;
    score += r.score;
  }
  const total = questions.length;
  score = Math.round(score * 100) / 100;
  return { score, total, percent: total ? Math.round((score / total) * 100) : 0, results };
}

/**
 * A shuffled copy of an array. Pass `random` to make it repeatable in tests.
 * @template T
 * @param {T[]} items
 * @param {() => number} [random]
 * @returns {T[]}
 */
export function shuffle(items, random = Math.random) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * The letters of a word in a new order (never the original order, when that is possible),
 * for the spelling scramble game.
 * @param {string} word
 * @param {() => number} [random]
 */
export function scramble(word, random = Math.random) {
  // Several words ("the tree"): scramble each word and keep the spaces where they are.
  if (/\s/.test(word.trim())) {
    return word
      .split(/(\s+)/)
      .map((part) => (/\s/.test(part) ? part : scramble(part, random)))
      .join('');
  }
  const letters = [...word];
  if (new Set(letters).size < 2) return word;
  for (let tries = 0; tries < 20; tries++) {
    const s = shuffle(letters, random).join('');
    if (s !== word) return s;
  }
  return [...letters.slice(1), letters[0]].join('');
}

/**
 * Picks `count` wrong answers from a deck to go with the right one, for multiple choice games.
 * @param {{ id: string, back: string }[]} cards
 * @param {string} cardId  the card being asked
 * @param {number} [count]
 * @param {() => number} [random]
 */
export function distractors(cards, cardId, count = 3, random = Math.random) {
  const right = cards.find((c) => c.id === cardId)?.back;
  const seen = new Set([normalize(right)]);
  const out = [];
  for (const c of shuffle(cards, random)) {
    const key = normalize(c.back);
    if (c.id === cardId || seen.has(key)) continue;
    seen.add(key);
    out.push(c.back);
    if (out.length === count) break;
  }
  return out;
}
