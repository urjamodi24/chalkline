import { normalize, shuffle } from './quiz.js';

/**
 * Rules for the deck games Memory Flip, Hangman and Sorting. Pure functions: the screens are
 * in apps/web/components/games/. Pass `random` to make shuffles repeatable in tests.
 */

// ---------- Memory Flip ----------

/**
 * Face-down tiles for a round: each chosen card's front and back as two separate tiles.
 * @param {{ id: string }[]} cards
 * @param {number} [pairs]  how many cards to use
 * @returns {{ key: string, cardId: string, side: 'front' | 'back' }[]}
 */
export function memoryTiles(cards, pairs = 6, random = Math.random) {
  const chosen = shuffle(cards, random).slice(0, pairs);
  const tiles = chosen.flatMap((c) => [
    { key: `${c.id}:front`, cardId: c.id, side: 'front' },
    { key: `${c.id}:back`, cardId: c.id, side: 'back' },
  ]);
  return shuffle(tiles, random);
}

/** True when two turned tiles are the front and back of the same card. */
export function isPair(a, b) {
  return !!a && !!b && a.cardId === b.cardId && a.side !== b.side;
}

// ---------- Hangman ----------

export const MAX_WRONG = 6;
const LETTER = /\p{L}/u;
const isLetter = (ch) => LETTER.test(ch);

/** A letter as it is compared: lower case, without accents, so "é" is guessed with "e". */
export function foldLetter(ch) {
  return String(ch).normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase();
}

/** True for a term that works as a word to guess: one or two words, with some letters. */
export function isGuessable(term) {
  const t = String(term ?? '').trim();
  return t.length > 0 && t.length <= 30 && t.split(/\s+/).length <= 2 && [...t].some(isLetter);
}

/**
 * Where a game of Hangman stands.
 * @param {string} term  the word to guess
 * @param {string[]} guesses  letters guessed so far
 * @returns {{ mask: (string | null)[], wrong: number, wrongLetters: string[], solved: boolean, lost: boolean }}
 *   mask has each character of the term, or null where a letter is still hidden;
 *   spaces, hyphens and other non-letters are always shown.
 */
export function hangmanState(term, guesses) {
  const word = String(term).trim();
  const letters = new Set([...word].filter(isLetter).map(foldLetter));
  const guessed = new Set(guesses.map(foldLetter));
  const wrongLetters = [...guessed].filter((g) => !letters.has(g));
  const solved = [...letters].every((l) => guessed.has(l));
  return {
    mask: [...word].map((ch) => (!isLetter(ch) || guessed.has(foldLetter(ch)) ? ch : null)),
    wrong: wrongLetters.length,
    wrongLetters,
    solved,
    lost: !solved && wrongLetters.length >= MAX_WRONG,
  };
}

// ---------- Sorting ----------

/** A card's category, trimmed; '' when it has none. */
export function categoryOf(card) {
  return typeof card?.category === 'string' ? card.category.trim() : '';
}

/** The different categories in a deck, in the order first used. "Mammals" and "mammals" are one. */
export function categoriesOf(cards) {
  const seen = new Map();
  for (const c of cards) {
    const name = categoryOf(c);
    if (name && !seen.has(normalize(name))) seen.set(normalize(name), name);
  }
  return [...seen.values()];
}

/**
 * Cards to sort in one round: at most `max`, with at least one from every category (while
 * there is room), so every bucket is needed.
 */
export function sortingRound(cards, max = 8, random = Math.random) {
  const sortable = shuffle(
    cards.filter((c) => categoryOf(c)),
    random,
  );
  const round = [];
  const covered = new Set();
  for (const c of sortable) {
    const key = normalize(categoryOf(c));
    if (!covered.has(key) && round.length < max) {
      covered.add(key);
      round.push(c);
    }
  }
  for (const c of sortable) {
    if (round.length >= max) break;
    if (!round.includes(c)) round.push(c);
  }
  return shuffle(round, random);
}

/**
 * Marks a sorting round.
 * @param {{ id: string, category?: string }[]} cards
 * @param {Record<string, string>} placed  card id -> the category it was put in
 * @returns {{ right: number, total: number, wrong: string[] }} wrong = ids of misplaced cards
 */
export function checkSorting(cards, placed) {
  const wrong = cards
    .filter((c) => normalize(placed?.[c.id] ?? '') !== normalize(categoryOf(c)))
    .map((c) => c.id);
  return { right: cards.length - wrong.length, total: cards.length, wrong };
}
