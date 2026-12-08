import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { csvCell, quizResultsCsv, resultsFileName, toCsv } from './resultsCsv.js';

/** A tiny CSV reader for checking the output (quoted cells only, as we write them). */
function parse(csv) {
  return csv.split('\r\n').map((line) => {
    const cells = [];
    let i = 0;
    while (i < line.length) {
      if (line[i] === '"') {
        let v = '';
        i++;
        while (i < line.length) {
          if (line[i] === '"' && line[i + 1] === '"') {
            v += '"';
            i += 2;
          } else if (line[i] === '"') {
            i++;
            break;
          } else v += line[i++];
        }
        cells.push(v);
      } else {
        const end = line.indexOf(',', i);
        cells.push(line.slice(i, end < 0 ? line.length : end));
        i = end < 0 ? line.length : end;
      }
      if (line[i] === ',') i++;
    }
    return cells;
  });
}

const QUESTIONS = [
  { id: 'a', prompt: 'Capital of France?', right: 'Paris' },
  { id: 'b', prompt: 'Pick the primes', right: '2, 3' },
];

describe('quizResultsCsv', () => {
  it('writes a header, the right answers, then one row per attempt, oldest first', () => {
    const csv = quizResultsCsv(
      {
        questions: QUESTIONS,
        attempts: [
          {
            name: 'Bo',
            guest: true,
            mode: 'live',
            submittedAt: Date.UTC(2026, 11, 8, 10, 5),
            score: 0.5,
            total: 2,
            answers: { b: { text: '2', correct: false, score: 0.5 } },
          },
          {
            name: 'Ana',
            mode: 'homework',
            late: true,
            submittedAt: Date.UTC(2026, 11, 8, 9, 0),
            score: 2,
            total: 2,
            answers: { a: { text: 'Paris', correct: true }, b: { text: '2, 3', correct: true } },
          },
        ],
      },
      { time: (ms) => new Date(ms).toISOString().slice(11, 16) },
    );
    assert.deepEqual(parse(csv), [
      [
        'Name',
        'Guest',
        'Mode',
        'Handed in',
        'Late',
        'Score',
        'Out of',
        'Percent',
        'Q1 Capital of France?',
        'Q1 mark',
        'Q2 Pick the primes',
        'Q2 mark',
      ],
      ['Right answer', '', '', '', '', '', '', '', 'Paris', '1', '2, 3', '1'],
      ['Ana', 'no', 'homework', '09:00', 'yes', '2', '2', '100', 'Paris', '1', '2, 3', '1'],
      ['Bo', 'yes', 'live', '10:05', 'no', '0.5', '2', '25', '', '0', '2', '0.5'],
    ]);
  });

  it('keeps commas, quotes and new lines inside a cell', () => {
    assert.equal(csvCell('He said "hi", then\nleft'), '"He said ""hi"", then\nleft"');
  });

  it('never lets an answer run as a spreadsheet formula', () => {
    for (const bad of ['=HYPERLINK("http://x")', '+1', '-2+3', '@SUM(A1)', '\tx']) {
      assert.ok(parse(toCsv([[bad]]))[0][0].startsWith("'"), bad);
    }
    // Numbers we write ourselves stay numbers.
    assert.equal(toCsv([[-1, 0.333333]]), '-1,0.33');
  });
});

describe('resultsFileName', () => {
  it('makes a safe file name from the title', () => {
    const day = Date.UTC(2026, 11, 8);
    assert.equal(
      resultsFileName('Volcanoes: Quiz #2 é', day),
      'volcanoes-quiz-2-e-results-2026-12-08.csv',
    );
    assert.equal(resultsFileName('', day), 'quiz-results-2026-12-08.csv');
    assert.equal(resultsFileName('日本語', day), 'quiz-results-2026-12-08.csv');
  });
});
