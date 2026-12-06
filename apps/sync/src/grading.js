/**
 * Quizzes on the server: reading a quiz out of its Yjs document, the version of each
 * question students see (no answers), and marking.
 *
 * Marking matches packages/shared/src/quiz.js (grading.test.js checks that they agree).
 * The sync server is deployed on its own, so it cannot import the shared package.
 *
 * Students answer match questions with the text they chose for each left item,
 * e.g. { 0: 'house', 1: 'tree' }, because they never see which right item belongs where.
 * Order questions are answered with the items' text in the chosen order, multi questions
 * with the chosen option indexes, and number questions with the number.
 */

const str = (v, max) => typeof v === 'string' && v.length <= max;

// Pictures: the same rules as packages/shared/src/images.js.
const MAX_INLINE_IMAGE = 200_000;
const DATA_URL = /^data:image\/(webp|jpeg|png|gif);base64,[A-Za-z0-9+/]+={0,2}$/;

function isImageSrc(src) {
  if (typeof src !== 'string') return false;
  if (src.startsWith('data:')) return src.length <= MAX_INLINE_IMAGE && DATA_URL.test(src);
  if (src.length > 2000) return false;
  try {
    return new URL(src).protocol === 'https:';
  } catch {
    return false;
  }
}

/** `{ src, alt? }` with a usable src. */
export function isImage(v) {
  return (
    !!v && typeof v === 'object' && isImageSrc(v.src) && (v.alt === undefined || str(v.alt, 300))
  );
}

/** Options are text, or { text, image } once they have a picture. */
const isOption = (o) =>
  str(o, 200) ||
  (!!o && typeof o === 'object' && str(o.text, 200) && (o.image === undefined || isImage(o.image)));

/** An option's text, whichever kind it is. */
export const optionText = (o) => (typeof o === 'string' ? o : (o?.text ?? ''));

/** How to name an option in a written-out answer: its text, or which picture it is. */
const optionName = (q, i) => optionText(q.options[i]) || `Option ${i + 1} (picture)`;

/** True when a question is complete enough to be asked (same rules as the shared zod schema). */
export function isValidQuestion(q) {
  if (!q || typeof q !== 'object' || !str(q.id, 200) || q.id.length === 0 || !str(q.prompt, 500)) {
    return false;
  }
  if (q.image !== undefined && !isImage(q.image)) return false;
  switch (q.type) {
    case 'mcq':
      return (
        Array.isArray(q.options) &&
        q.options.length >= 2 &&
        q.options.length <= 6 &&
        q.options.every(isOption) &&
        Number.isInteger(q.answer) &&
        q.answer >= 0 &&
        q.answer < q.options.length
      );
    case 'truefalse':
      return typeof q.answer === 'boolean';
    case 'gap':
      return (
        str(q.answer, 200) &&
        q.answer.length > 0 &&
        (q.alternatives === undefined ||
          (Array.isArray(q.alternatives) && q.alternatives.every((a) => str(a, 200))))
      );
    case 'match':
      return (
        Array.isArray(q.pairs) &&
        q.pairs.length >= 2 &&
        q.pairs.length <= 8 &&
        q.pairs.every((p) => Array.isArray(p) && p.length === 2 && str(p[0], 200) && str(p[1], 200))
      );
    case 'multi':
      return (
        Array.isArray(q.options) &&
        q.options.length >= 2 &&
        q.options.length <= 8 &&
        q.options.every(isOption) &&
        Array.isArray(q.answers) &&
        q.answers.length >= 1 &&
        new Set(q.answers).size === q.answers.length &&
        q.answers.every((a) => Number.isInteger(a) && a >= 0 && a < q.options.length)
      );
    case 'order':
      return (
        Array.isArray(q.items) &&
        q.items.length >= 2 &&
        q.items.length <= 8 &&
        q.items.every((t) => str(t, 200) && t.length > 0) &&
        new Set(q.items.map((t) => normalize(t))).size === q.items.length
      );
    case 'number':
      return (
        Number.isFinite(q.answer) &&
        (q.tolerance === undefined || (Number.isFinite(q.tolerance) && q.tolerance >= 0))
      );
    default:
      return false;
  }
}

/** Reads a typed number, accepting a decimal comma ("2,5"). NaN when it is not a number. */
export function readNumber(value) {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string' || !value.trim()) return NaN;
  return Number(value.trim().replace(',', '.'));
}

/** Trims, squashes spaces, and optionally ignores case and accents. */
export function normalize(text, { ignoreCase = true, ignoreAccents = false } = {}) {
  let s = String(text ?? '')
    .trim()
    .replace(/\s+/g, ' ');
  if (ignoreAccents) {
    s = s.replace(/ß/g, 'ss').normalize('NFD').replace(/[̀-ͯ]/g, '');
  }
  return ignoreCase ? s.toLocaleLowerCase() : s;
}

/** A repeatable shuffle, seeded by a string, so a question's options keep their order. */
function seededShuffle(items, seed) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const random = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** What a student sees of a question: everything except the answer. */
export function publicQuestion(q) {
  const base = { id: q.id, type: q.type, prompt: q.prompt };
  if (q.image) base.image = q.image;
  switch (q.type) {
    case 'mcq':
      return { ...base, options: q.options };
    case 'match':
      return {
        ...base,
        left: q.pairs.map((p) => p[0]),
        right: seededShuffle([...new Set(q.pairs.map((p) => p[1]))], `${q.id}:right`),
      };
    case 'multi':
      return { ...base, options: q.options };
    case 'order': {
      // Never shown in the right order, so leaving it as it is cannot score.
      let items = seededShuffle(q.items, `${q.id}:order`);
      if (items.every((t, i) => t === q.items[i])) items = [...items.slice(1), items[0]];
      return { ...base, items };
    }
    default:
      return base;
  }
}

/** The right answer written out, for showing after marking. */
export function rightAnswer(q) {
  switch (q.type) {
    case 'mcq':
      return optionName(q, q.answer);
    case 'truefalse':
      return q.answer ? 'True' : 'False';
    case 'gap':
      return [q.answer, ...(q.alternatives || [])].join(' or ');
    case 'match':
      return q.pairs.map((p) => `${p[0]} = ${p[1]}`).join(', ');
    case 'multi':
      return q.answers.map((a) => optionName(q, a)).join(', ');
    case 'order':
      return q.items.join(' → ');
    case 'number':
      return q.tolerance ? `${q.answer} (± ${q.tolerance})` : String(q.answer);
    default:
      return '';
  }
}

/**
 * A student's answer written out, for the tutor's results page. Empty when not answered.
 * Takes a response already passed through cleanResponses.
 */
export function responseText(q, r) {
  if (r === undefined || r === null) return '';
  switch (q.type) {
    case 'mcq':
      return Number.isInteger(r) && r >= 0 && r < q.options.length ? optionName(q, r) : '';
    case 'truefalse':
      return r ? 'True' : 'False';
    case 'gap':
      return String(r);
    case 'match':
      return q.pairs
        .map((p, i) => (r[i] ? `${p[0]} = ${r[i]}` : null))
        .filter(Boolean)
        .join(', ');
    case 'multi':
      return r.map((i) => optionName(q, i)).join(', ');
    case 'order':
      return r.join(' → ');
    case 'number':
      return String(r);
    default:
      return '';
  }
}

/**
 * Marks one response. Score is 0 to 1; match questions earn part of the point per pair.
 * @returns {{ correct: boolean, score: number }}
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
      if (typeof response !== 'string') return { correct: false, score: 0 };
      const given = normalize(response, opts);
      const correct =
        given.length > 0 &&
        [q.answer, ...(q.alternatives || [])].some((a) => normalize(a, opts) === given);
      return { correct, score: correct ? 1 : 0 };
    }
    case 'match': {
      if (typeof response !== 'object') return { correct: false, score: 0 };
      const right = q.pairs.filter((p, i) => response[i] === p[1]).length;
      return { correct: right === q.pairs.length, score: right / q.pairs.length };
    }
    case 'multi': {
      if (!Array.isArray(response)) return { correct: false, score: 0 };
      const picked = new Set(response);
      const right = q.answers.filter((a) => picked.has(a)).length;
      const wrong = [...picked].filter((p) => !q.answers.includes(p)).length;
      const correct = right === q.answers.length && wrong === 0;
      return { correct, score: Math.max(0, (right - wrong) / q.answers.length) };
    }
    case 'order': {
      if (!Array.isArray(response)) return { correct: false, score: 0 };
      const inPlace = q.items.filter(
        (item, i) => normalize(response[i], opts) === normalize(item, opts),
      ).length;
      return { correct: inPlace === q.items.length, score: inPlace / q.items.length };
    }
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

/** Marks a whole quiz. Responses are keyed by question id. */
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
 * Reads a quiz out of its Yjs document: `meta` (title, ignoreCase, ignoreAccents, dueAt)
 * and `questions` (id -> question with an `order`).
 * @param {import('yjs').Doc} doc
 */
/**
 * The quiz's look, passed to students as saved. The web app checks every field before using
 * it (apps/web/lib/theme.js); here it only has to be a small plain object.
 */
export function cleanTheme(theme) {
  if (!theme || typeof theme !== 'object' || Array.isArray(theme)) return null;
  return JSON.stringify(theme).length <= 300_000 ? theme : null;
}

export function readQuiz(doc) {
  const meta = doc.getMap('meta').toJSON();
  const questions = Object.values(doc.getMap('questions').toJSON())
    .filter(isValidQuestion)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  return {
    title: typeof meta.title === 'string' ? meta.title.slice(0, 120) : '',
    dueAt: Number.isFinite(meta.dueAt) ? meta.dueAt : null,
    settings: { ignoreCase: meta.ignoreCase ?? true, ignoreAccents: meta.ignoreAccents ?? false },
    theme: cleanTheme(meta.theme),
    questions,
  };
}

/** Keeps responses small and shaped like answers before they are stored. */
export function cleanResponses(questions, responses) {
  const out = {};
  if (!responses || typeof responses !== 'object') return out;
  for (const q of questions) {
    const r = responses[q.id];
    if (r === undefined || r === null) continue;
    if (q.type === 'gap' && typeof r === 'string') out[q.id] = r.slice(0, 200);
    else if (q.type === 'mcq' && Number.isInteger(r)) out[q.id] = r;
    else if (q.type === 'truefalse' && typeof r === 'boolean') out[q.id] = r;
    else if (q.type === 'match' && typeof r === 'object') {
      const m = {};
      q.pairs.forEach((_, i) => {
        if (typeof r[i] === 'string') m[i] = r[i].slice(0, 200);
      });
      out[q.id] = m;
    } else if (q.type === 'multi' && Array.isArray(r)) {
      out[q.id] = [
        ...new Set(r.filter((i) => Number.isInteger(i) && i >= 0 && i < q.options.length)),
      ];
    } else if (q.type === 'order' && Array.isArray(r)) {
      out[q.id] = r
        .slice(0, q.items.length)
        .filter((t) => typeof t === 'string')
        .map((t) => t.slice(0, 200));
    } else if (q.type === 'number') {
      const n = readNumber(r);
      if (Number.isFinite(n)) out[q.id] = n;
    }
  }
  return out;
}

/**
 * The quiz maker's results: each question with its right answer, and each saved attempt
 * with every answer written out and marked against the quiz as it is now.
 * @param {{ title: string, questions: object[], settings: object }} quiz  from readQuiz
 * @param {object[]} rows  quiz_results rows
 * @param {Record<string, string>} names  display names by account id
 */
export function resultsView(quiz, rows, names) {
  const questions = quiz.questions.map((q) => ({
    id: q.id,
    type: q.type,
    prompt: q.prompt,
    right: rightAnswer(q),
  }));
  const attempts = rows.map((r) => {
    const responses = cleanResponses(quiz.questions, r.responses);
    const graded = gradeQuiz(quiz.questions, responses, quiz.settings);
    return {
      id: r.id,
      name: r.user_id ? names[r.user_id] || 'A student' : r.guest_name || 'Guest',
      guest: !r.user_id,
      mode: r.mode,
      submittedAt: Date.parse(r.submitted_at),
      late: Boolean(r.due_at && Date.parse(r.submitted_at) > Date.parse(r.due_at)),
      // The score the student was given when they handed in. The ticks below are marked
      // against the quiz as it is now, so they can differ if questions were edited since.
      score: Number(r.score),
      total: r.total,
      answers: Object.fromEntries(
        quiz.questions.map((q) => [
          q.id,
          {
            text: responseText(q, responses[q.id]),
            correct: graded.results[q.id].correct,
            score: graded.results[q.id].score,
          },
        ]),
      ),
    };
  });
  return { title: quiz.title, questions, attempts };
}
