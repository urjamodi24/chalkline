import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  distractors,
  gradeQuestion,
  gradeQuiz,
  isValidQuestion,
  normalize,
  scramble,
  shuffle,
} from './quiz.js';

// Repeatable "random" numbers for tests.
function seeded(seed = 1) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

const mcq = {
  id: 'q1',
  type: 'mcq',
  prompt: 'der Hund?',
  options: ['cat', 'dog', 'house'],
  answer: 1,
};
const tf = { id: 'q2', type: 'truefalse', prompt: 'Katze is feminine', answer: true };
const gap = { id: 'q3', type: 'gap', prompt: 'Ich ___ müde', answer: 'bin', alternatives: [] };
const city = {
  id: 'q4',
  type: 'gap',
  prompt: 'Capital of Bavaria',
  answer: 'München',
  alternatives: ['Munich'],
};
const match = {
  id: 'q5',
  type: 'match',
  prompt: 'Match the words',
  pairs: [
    ['Hund', 'dog'],
    ['Katze', 'cat'],
    ['Haus', 'house'],
    ['Baum', 'tree'],
  ],
};

describe('normalize', () => {
  it('ignores case and extra spaces by default', () => {
    assert.equal(normalize('  Ich  BIN '), 'ich bin');
  });

  it('can ignore accents, including ß', () => {
    assert.equal(normalize('München', { ignoreAccents: true }), 'munchen');
    assert.equal(normalize('Straße', { ignoreAccents: true }), 'strasse');
    assert.equal(normalize('München'), 'münchen');
  });
});

describe('gradeQuestion', () => {
  it('grades multiple choice and true/false', () => {
    assert.deepEqual(gradeQuestion(mcq, 1), { correct: true, score: 1 });
    assert.deepEqual(gradeQuestion(mcq, 0), { correct: false, score: 0 });
    assert.deepEqual(gradeQuestion(tf, true), { correct: true, score: 1 });
    assert.deepEqual(gradeQuestion(tf, undefined), { correct: false, score: 0 });
  });

  it('grades fill the gap with the ignore-case and ignore-accents options', () => {
    assert.equal(gradeQuestion(gap, ' BIN ').correct, true);
    assert.equal(gradeQuestion(gap, 'BIN', { ignoreCase: false }).correct, false);
    assert.equal(gradeQuestion(city, 'munchen').correct, false);
    assert.equal(gradeQuestion(city, 'munchen', { ignoreAccents: true }).correct, true);
    assert.equal(gradeQuestion(city, 'munich').correct, true);
    assert.equal(gradeQuestion(gap, '').correct, false);
  });

  it('gives part marks for match pairs', () => {
    assert.deepEqual(gradeQuestion(match, { 0: 0, 1: 1, 2: 2, 3: 3 }), { correct: true, score: 1 });
    assert.deepEqual(gradeQuestion(match, { 0: 0, 1: 1, 2: 3, 3: 2 }), {
      correct: false,
      score: 0.5,
    });
  });
});

describe('gradeQuiz', () => {
  it('adds up a whole quiz', () => {
    const result = gradeQuiz([mcq, tf, gap, match], {
      q1: 1,
      q2: false,
      q3: 'bin',
      q5: { 0: 0, 1: 1, 2: 3, 3: 2 },
    });
    assert.equal(result.score, 2.5);
    assert.equal(result.total, 4);
    assert.equal(result.percent, 63);
    assert.equal(result.results.q2.correct, false);
  });
});

describe('question schema', () => {
  it('accepts each type and rejects broken ones', () => {
    for (const q of [mcq, tf, gap, match]) assert.equal(isValidQuestion(q), true);
    assert.equal(isValidQuestion({ ...mcq, options: ['only one'] }), false);
    assert.equal(isValidQuestion({ ...gap, answer: '' }), false);
  });
});

const multi = {
  id: 'q6',
  type: 'multi',
  prompt: 'Which are prime numbers?',
  options: ['2', '4', '5', '9'],
  answers: [0, 2],
};
const order = {
  id: 'q7',
  type: 'order',
  prompt: 'Smallest to largest',
  items: ['mouse', 'cat', 'horse'],
};
const number = {
  id: 'q8',
  type: 'number',
  prompt: 'Pi to 2 places',
  answer: 3.14,
  tolerance: 0.01,
};

describe('newer question types', () => {
  it('validates them', () => {
    for (const q of [multi, order, number]) assert.equal(isValidQuestion(q), true);
    assert.equal(isValidQuestion({ ...multi, answers: [] }), false);
    assert.equal(isValidQuestion({ ...multi, answers: [0, 9] }), false);
    assert.equal(isValidQuestion({ ...multi, answers: [0, 0] }), false);
    assert.equal(isValidQuestion({ ...order, items: ['a', 'A'] }), false);
    assert.equal(isValidQuestion({ ...order, items: ['a', ''] }), false);
    assert.equal(isValidQuestion({ ...number, tolerance: -1 }), false);
  });

  it('gives part marks for choose-all, and takes them away for wrong picks', () => {
    assert.deepEqual(gradeQuestion(multi, [2, 0]), { correct: true, score: 1 });
    assert.deepEqual(gradeQuestion(multi, [0]), { correct: false, score: 0.5 });
    assert.deepEqual(gradeQuestion(multi, [0, 1]), { correct: false, score: 0 });
    assert.deepEqual(gradeQuestion(multi, [0, 1, 2, 3]), { correct: false, score: 0 });
    assert.deepEqual(gradeQuestion(multi, 'x'), { correct: false, score: 0 });
  });

  it('marks order per item in place', () => {
    assert.deepEqual(gradeQuestion(order, ['Mouse', 'cat', 'horse']), { correct: true, score: 1 });
    assert.equal(gradeQuestion(order, ['mouse', 'horse', 'cat']).score, 1 / 3);
  });

  it('accepts numbers within the tolerance, with a decimal comma', () => {
    assert.equal(gradeQuestion(number, 3.14).correct, true);
    assert.equal(gradeQuestion(number, '3,15').correct, true);
    assert.equal(gradeQuestion(number, 3.16).correct, false);
    assert.equal(gradeQuestion(number, 'pi').correct, false);
    assert.equal(gradeQuestion({ ...number, tolerance: 0 }, '3.14').correct, true);
  });
});

describe('game helpers', () => {
  it('shuffles without losing items', () => {
    const out = shuffle([1, 2, 3, 4, 5], seeded(3));
    assert.deepEqual([...out].sort(), [1, 2, 3, 4, 5]);
  });

  it('scrambles a word into a different order of the same letters', () => {
    const s = scramble('Katze', seeded(7));
    assert.notEqual(s, 'Katze');
    assert.deepEqual([...s].sort(), [...'Katze'].sort());
    assert.equal(scramble('aaa'), 'aaa');
    const two = scramble('the tree', seeded(5));
    assert.equal(two.indexOf(' '), 3, 'keeps the space between words');
  });

  it('picks distinct wrong answers that are not the right one', () => {
    const cards = [
      { id: 'a', back: 'dog' },
      { id: 'b', back: 'cat' },
      { id: 'c', back: 'Dog' },
      { id: 'd', back: 'tree' },
      { id: 'e', back: 'house' },
    ];
    const wrong = distractors(cards, 'a', 3, seeded(2));
    assert.equal(wrong.length, 3);
    assert.ok(!wrong.map((w) => w.toLowerCase()).includes('dog'));
    assert.equal(new Set(wrong).size, 3);
  });
});
