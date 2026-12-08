/**
 * Quiz results as a CSV file, for a spreadsheet (issue #7, "CSV download").
 *
 * One row per attempt: who, how, when, the score, then each question's answer and mark.
 * The first row under the header holds the right answers.
 *
 * Students type the answers, so a cell that a spreadsheet would read as a formula (starting
 * with = + - @, a tab or a carriage return) gets a ' in front, so it is shown as text and
 * never run ("CSV injection").
 */

/** One CSV cell: always quoted, quotes doubled, formulas made harmless. */
export function csvCell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

/** A number in a cell: kept as a number (negatives too), unlike text. */
const num = (n) => (Number.isFinite(n) ? String(Math.round(n * 100) / 100) : '');

/** Rows to CSV text, with Windows line ends (what Excel expects). */
export function toCsv(rows) {
  return rows
    .map((row) => row.map((c) => (typeof c === 'number' ? num(c) : csvCell(c))).join(','))
    .join('\r\n');
}

const defaultTime = (ms) => new Date(ms).toISOString().replace('T', ' ').slice(0, 16);

/**
 * @param {{ title?: string,
 *   questions: { id: string, prompt: string, right: string }[],
 *   attempts: { name: string, guest?: boolean, mode: string, submittedAt: number, late?: boolean,
 *     score: number, total: number,
 *     answers: Record<string, { text?: string, correct?: boolean, score?: number }> }[] }} results
 * @param {{ time?: (ms: number) => string }} [opts]  how to write the hand-in time
 * @returns {string}
 */
export function quizResultsCsv({ questions, attempts }, { time = defaultTime } = {}) {
  const header = ['Name', 'Guest', 'Mode', 'Handed in', 'Late', 'Score', 'Out of', 'Percent'];
  questions.forEach((q, i) => {
    header.push(`Q${i + 1} ${q.prompt}`.slice(0, 200), `Q${i + 1} mark`);
  });

  const key = ['Right answer', '', '', '', '', '', '', ''];
  for (const q of questions) key.push(q.right ?? '', 1);

  const rows = [...attempts]
    .sort((a, b) => a.submittedAt - b.submittedAt)
    .map((a) => {
      const row = [
        a.name,
        a.guest ? 'yes' : 'no',
        a.mode === 'live' ? 'live' : 'homework',
        time(a.submittedAt),
        a.late ? 'yes' : 'no',
        a.score,
        a.total,
        a.total ? Math.round((a.score / a.total) * 100) : 0,
      ];
      for (const q of questions) {
        const answer = a.answers?.[q.id];
        // A mark from 0 to 1: part marks for questions such as choose-all.
        const mark = answer ? (answer.correct ? 1 : (answer.score ?? 0)) : 0;
        row.push(answer?.text ?? '', mark);
      }
      return row;
    });

  return toCsv([header, key, ...rows]);
}

/** A file name for the download, e.g. "volcanoes-quiz-results-2026-12-08.csv". */
export function resultsFileName(title, now = Date.now()) {
  const slug =
    String(title || 'quiz')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50) || 'quiz';
  return `${slug}-results-${new Date(now).toISOString().slice(0, 10)}.csv`;
}
