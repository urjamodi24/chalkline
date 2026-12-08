/**
 * Turning pasted text or a document's text into flashcards.
 *
 * Recognised, in this order:
 * 1. Labelled pairs:      "Q: …" then "A: …" (also "Question 1:", "Answer -", "Ans.").
 *                         Lines after a label, until the next label, belong to it.
 * 2. Tables:              rows of cells (CSV, Word tables, tab-separated lines). A header row
 *                         such as "Question | Answer" or "Term | Definition" is skipped, and a
 *                         "Category" column, if the header names one, is kept.
 * 3. Numbered questions:  "1. …" with the answer on the following lines, until the next number.
 * 4. One card per line:   "question - answer", "question: answer", "question = answer",
 *                         "question | answer", "question<Tab>answer", or "question? answer".
 *                         The separator used by most lines wins.
 * 5. Question lines:      a line ending in "?" and the answer on the lines below it.
 * Of 2 to 5, whichever finds the most cards is used.
 *
 * This only reads text; files are turned into text (and table rows) in the browser
 * (apps/web/lib/cardImportFiles.js).
 */

export const MAX_IMPORT_CARDS = 500;
export const MAX_IMPORT_SIDE = 2000;
export const MAX_IMPORT_CATEGORY = 60;

/**
 * @typedef {{ front: string, back: string, category?: string }} ImportedCard
 * @typedef {'labels' | 'table' | 'numbered' | 'lines' | 'questions'} ImportFormat
 * @typedef {{ cards: ImportedCard[], format: ImportFormat | null, truncated: boolean }} ImportResult
 */

const clean = (s) =>
  String(s ?? '')
    .replace(/[   ]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();

const side = (s) => clean(s).slice(0, MAX_IMPORT_SIDE);

/** Lines of text, without a byte order mark, Windows line ends or list bullets. */
function linesOf(text) {
  return String(text ?? '')
    .replace(/^﻿/, '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.replace(/^\s*[•◦▪●○■□➢►\-*]\s+/, '').replace(/\s+$/, ''));
}

const joinLines = (lines) =>
  lines
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n');

function finish(cards, format) {
  const kept = cards
    .map((c) => {
      const card = { front: side(c.front), back: side(c.back) };
      const category = clean(c.category).slice(0, MAX_IMPORT_CATEGORY);
      if (category) card.category = category;
      return card;
    })
    .filter((c) => c.front && c.back);
  return {
    cards: kept.slice(0, MAX_IMPORT_CARDS),
    format: kept.length ? format : null,
    truncated: kept.length > MAX_IMPORT_CARDS,
  };
}

// ---------- 1. Labelled pairs ----------

// "Q:", "Q1.", "Question 3 -", "2. Q:", "Front:", "Term:"
const Q_LABEL =
  /^\s*(?:\d{1,3}\s*[.)]\s*)?(?:(?:q|question)\s*\d{0,3}\s*[:.)\-–—]|(?:front|term)\s*:)\s*/i;
// "A:", "A -", "Ans.", "Answer 3:", "Back:", "Definition:". Not "A." or "A)", which are
// usually multiple-choice options.
const A_LABEL =
  /^\s*(?:(?:a|ans|answer)\s*\d{0,3}\s*[:\-–—]|(?:ans|answer)\s*\d{0,3}\s*[.)]|(?:back|definition)\s*:)\s*/i;

function byLabels(lines) {
  const cards = [];
  let q = null;
  let a = null;
  let mode = null;
  const push = () => {
    if (q && a) cards.push({ front: joinLines(q), back: joinLines(a) });
    q = a = mode = null;
  };
  for (const line of lines) {
    if (Q_LABEL.test(line)) {
      push();
      q = [line.replace(Q_LABEL, '')];
      mode = 'q';
    } else if (q && A_LABEL.test(line)) {
      a = [...(a || []), line.replace(A_LABEL, '')];
      mode = 'a';
    } else if (mode === 'q') q.push(line);
    else if (mode === 'a') a.push(line);
  }
  push();
  return cards;
}

// ---------- 2. Tables ----------

const HEADER_FRONT = /^(questions?|q|front|terms?|words?|prompts?|english|concepts?|key ?terms?)$/i;
const HEADER_BACK =
  /^(answers?|a|back|definitions?|meanings?|translations?|explanations?|responses?)$/i;
const HEADER_CATEGORY = /^(categor(y|ies)|groups?|topics?|sets?|tags?)$/i;
// Vocabulary tables are often headed by the two languages, e.g. "English | Spanish".
const LANGUAGE =
  /^(english|spanish|french|german|italian|portuguese|dutch|latin|greek|russian|polish|chinese|mandarin|cantonese|japanese|korean|arabic|hindi|urdu|gujarati|bengali|punjabi|tamil|telugu|marathi|turkish|swedish|norwegian|danish|finnish|hebrew|irish|welsh|vietnamese|thai|indonesian|malay|swahili)$/i;

/**
 * Cards from table rows: the first two filled columns, or the columns a header names.
 * @param {string[][]} rows
 * @returns {ImportResult & { header?: boolean }}  header: whether the first row was a header
 */
export function cardsFromRows(rows) {
  const filled = (rows || [])
    .map((r) => (Array.isArray(r) ? r.map(clean) : []))
    .filter((r) => r.some(Boolean));
  if (!filled.length) return finish([], 'table');
  let front = -1;
  let back = -1;
  let category = -1;
  const header = filled[0];
  header.forEach((cell, i) => {
    const word = cell.replace(/[:.]$/, '');
    if (front < 0 && HEADER_FRONT.test(word)) front = i;
    else if (back < 0 && HEADER_BACK.test(word)) back = i;
    else if (category < 0 && HEADER_CATEGORY.test(word)) category = i;
  });
  if (!(front >= 0 && back >= 0)) {
    const langs = header
      .map((c, i) => [c.replace(/[:.]$/, ''), i])
      .filter(([c]) => LANGUAGE.test(c));
    if (langs.length >= 2) {
      front = langs[0][1];
      back = langs[1][1];
    }
  }
  let body = filled;
  const hasHeader = front >= 0 && back >= 0;
  if (hasHeader) body = filled.slice(1);
  else {
    // No header: the two columns that are filled most often, in order.
    const width = Math.max(...filled.map((r) => r.length));
    const counts = Array.from({ length: width }, (_, i) => filled.filter((r) => r[i]).length);
    const order = counts
      .map((n, i) => [n, i])
      .filter(([n]) => n > 0)
      .sort((x, y) => y[0] - x[0] || x[1] - y[1])
      .slice(0, 2)
      .map(([, i]) => i)
      .sort((x, y) => x - y);
    if (order.length < 2) return finish([], 'table');
    [front, back] = order;
    category = -1;
  }
  const result = finish(
    body.map((r) => ({
      front: r[front],
      back: r[back],
      category: category >= 0 ? r[category] : '',
    })),
    'table',
  );
  return { ...result, header: hasHeader };
}

/** Splits CSV text (commas, or semicolons when those are used instead) into rows. */
export function parseCsv(text) {
  const src = String(text ?? '').replace(/^﻿/, '');
  const firstLine = src.split(/\r?\n/, 1)[0] || '';
  const count = (ch) => firstLine.split(ch).length - 1;
  const delimiter = count(';') > count(',') ? ';' : count('\t') > count(',') ? '\t' : ',';
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell.trim() === '') {
      quoted = true;
      cell = '';
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

// ---------- 3. Numbered questions ----------

const NUMBER = /^\s*(?:q(?:uestion)?\s*)?\d{1,3}\s*[.):]\s+/i;

function numbered(lines) {
  const cards = [];
  let q = null;
  let a = [];
  const push = () => {
    if (q && a.length) cards.push({ front: q, back: joinLines(a) });
    q = null;
    a = [];
  };
  for (const line of lines) {
    if (NUMBER.test(line)) {
      push();
      q = line.replace(NUMBER, '');
    } else if (q && line.trim()) a.push(line.replace(A_LABEL, ''));
  }
  push();
  return cards;
}

// ---------- 4. One card per line ----------

const SEPARATORS = [
  ['tab', /\t/],
  ['pipe', /\s+\|\s+/],
  ['equals', /\s+=\s+/],
  ['dash', /\s+[-–—]\s+/],
  ['colon', /:\s+/],
  ['question', /\?\s+/],
];

function oneLine(lines) {
  const usable = lines.map((l) => l.replace(/^\s*\d{1,3}\s*[.)]\s+/, '')).filter((l) => l.trim());
  let best = [];
  for (const [name, sep] of SEPARATORS) {
    const cards = [];
    for (const line of usable) {
      const m = line.match(sep);
      if (!m) continue;
      const cut = m.index;
      const front = line.slice(0, cut) + (name === 'question' ? '?' : '');
      const back = line.slice(cut + m[0].length);
      if (front.trim() && back.trim()) cards.push({ front, back });
    }
    if (cards.length > best.length) best = cards;
  }
  return best;
}

// ---------- 5. Question lines ----------

function questionLines(lines) {
  const cards = [];
  let q = null;
  let a = [];
  const push = () => {
    if (q && a.length) cards.push({ front: q, back: joinLines(a) });
    q = null;
    a = [];
  };
  for (const line of lines) {
    if (/\?\s*$/.test(line)) {
      push();
      q = line.replace(NUMBER, '');
    } else if (q && line.trim()) a.push(line.replace(A_LABEL, ''));
  }
  push();
  return cards;
}

/**
 * Finds flashcards in text, and in table rows if the document had any.
 * @param {string} text
 * @param {{ rows?: string[][] }} [opts]
 * @returns {ImportResult}
 */
export function parseCards(text, { rows } = {}) {
  const lines = linesOf(text);
  const labelled = byLabels(lines);
  if (labelled.length) return finish(labelled, 'labels');

  // Tab-separated lines are a table too, so a header row can be recognised.
  const tabbed = lines.filter((l) => l.includes('\t'));
  const tableRows = rows?.length
    ? rows
    : tabbed.length >= Math.max(2, lines.filter((l) => l.trim()).length * 0.6)
      ? tabbed.map((l) => l.split('\t'))
      : null;

  const table = tableRows ? cardsFromRows(tableRows) : { cards: [] };
  const candidates = [
    ['table', table.cards],
    ['numbered', numbered(lines)],
    ['lines', oneLine(lines)],
    ['questions', questionLines(lines)],
  ];
  // A table's header row is not a card, but other readings may count it as one.
  let [format, cards] = candidates[0];
  let score = cards.length + (table.header ? 1 : 0);
  for (const [f, c] of candidates.slice(1)) {
    if (c.length > score) [format, cards, score] = [f, c, c.length];
  }
  return finish(cards, format);
}
