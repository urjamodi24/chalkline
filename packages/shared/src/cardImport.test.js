import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_IMPORT_CARDS, cardsFromRows, parseCards, parseCsv } from './cardImport.js';

const pairs = (r) => r.cards.map((c) => [c.front, c.back]);

describe('parseCards', () => {
  it('reads Q: / A: pairs, with answers over several lines', () => {
    const r = parseCards(
      'Biology quiz\n\nQ: What is photosynthesis?\nA: How plants make food\nfrom sunlight.\n\nQuestion 2: What is a cell?\nAnswer - The smallest unit of life\n',
    );
    assert.equal(r.format, 'labels');
    assert.deepEqual(pairs(r), [
      ['What is photosynthesis?', 'How plants make food\nfrom sunlight.'],
      ['What is a cell?', 'The smallest unit of life'],
    ]);
  });

  it('reads Q1. / Ans. and Windows line ends', () => {
    const r = parseCards(
      'Q1. Capital of France?\r\nAns. Paris\r\nQ2) Capital of Spain?\r\nA: Madrid',
    );
    assert.deepEqual(pairs(r), [
      ['Capital of France?', 'Paris'],
      ['Capital of Spain?', 'Madrid'],
    ]);
  });

  it('does not take prose for labels', () => {
    const r = parseCards('Front-end - the part users see\nBack-end - the server side');
    assert.equal(r.format, 'lines');
    assert.deepEqual(pairs(r), [
      ['Front-end', 'the part users see'],
      ['Back-end', 'the server side'],
    ]);
  });

  it('reads "question - answer" lines, numbered or bulleted', () => {
    const r = parseCards('1. dog - perro\n2. cat – gato\n• house — casa\n\nnot a card');
    assert.equal(r.format, 'lines');
    assert.deepEqual(pairs(r), [
      ['dog', 'perro'],
      ['cat', 'gato'],
      ['house', 'casa'],
    ]);
  });

  it('reads "term: definition" lines', () => {
    const r = parseCards('Mitosis: cell division\nOsmosis: water moving through a membrane');
    assert.deepEqual(pairs(r), [
      ['Mitosis', 'cell division'],
      ['Osmosis', 'water moving through a membrane'],
    ]);
  });

  it('keeps colons after the first in the answer', () => {
    const r = parseCards('Ratio: 1:2 or 1: 3\nTime: 10:30');
    assert.deepEqual(pairs(r), [
      ['Ratio', '1:2 or 1: 3'],
      ['Time', '10:30'],
    ]);
  });

  it('reads "question? answer" on one line', () => {
    const r = parseCards('What is 2 + 2? 4\nWhat colour is the sky? Blue');
    assert.deepEqual(pairs(r), [
      ['What is 2 + 2?', '4'],
      ['What colour is the sky?', 'Blue'],
    ]);
  });

  it('reads numbered questions with answers on the next lines', () => {
    const r = parseCards(
      '1. Who wrote Hamlet?\nWilliam Shakespeare\n\n2. When did WW2 end?\nIn 1945,\nin Europe in May.\n3) Largest planet?\nAnswer: Jupiter',
    );
    assert.equal(r.format, 'numbered');
    assert.deepEqual(pairs(r), [
      ['Who wrote Hamlet?', 'William Shakespeare'],
      ['When did WW2 end?', 'In 1945,\nin Europe in May.'],
      ['Largest planet?', 'Jupiter'],
    ]);
  });

  it('reads question lines followed by answers', () => {
    const r = parseCards('What is H2O?\nWater\n\nWhat is NaCl?\nTable salt\n');
    assert.deepEqual(pairs(r), [
      ['What is H2O?', 'Water'],
      ['What is NaCl?', 'Table salt'],
    ]);
  });

  it('reads tab-separated text as a table and skips its header', () => {
    const r = parseCards('Term\tDefinition\nAtom\tSmallest unit of matter\nIon\tA charged atom');
    assert.equal(r.format, 'table');
    assert.deepEqual(pairs(r), [
      ['Atom', 'Smallest unit of matter'],
      ['Ion', 'A charged atom'],
    ]);
  });

  it('prefers table rows from a document when they give more cards', () => {
    const r = parseCards('Vocabulary list', {
      rows: [
        ['English', 'Spanish'],
        ['red', 'rojo'],
        ['blue', 'azul'],
      ],
    });
    assert.equal(r.format, 'table');
    assert.deepEqual(pairs(r), [
      ['red', 'rojo'],
      ['blue', 'azul'],
    ]);
  });

  it('finds nothing in plain prose', () => {
    const r = parseCards('This is a paragraph about cells.\nIt has no questions in it.');
    assert.equal(r.format, null);
    assert.deepEqual(r.cards, []);
  });

  it('drops half-cards and limits the number of cards', () => {
    assert.deepEqual(pairs(parseCards('Q: Only a question\nQ: Another\nA: Yes')), [
      ['Another', 'Yes'],
    ]);
    const many = Array.from({ length: MAX_IMPORT_CARDS + 5 }, (_, i) => `w${i} - m${i}`).join('\n');
    const r = parseCards(many);
    assert.equal(r.cards.length, MAX_IMPORT_CARDS);
    assert.equal(r.truncated, true);
  });
});

describe('cardsFromRows', () => {
  it('uses the header to find question, answer and category columns', () => {
    const r = cardsFromRows([
      ['#', 'Category', 'Question', 'Answer'],
      ['1', 'Mammals', 'Whale', 'Breathes air'],
      ['2', '', 'Bat', 'Flies'],
    ]);
    assert.deepEqual(r.cards, [
      { front: 'Whale', back: 'Breathes air', category: 'Mammals' },
      { front: 'Bat', back: 'Flies' },
    ]);
  });

  it('without a header, uses the two most filled columns', () => {
    const r = cardsFromRows([['', 'sun', 'sol', ''], ['', 'moon', 'luna', 'note'], []]);
    assert.deepEqual(pairs(r), [
      ['sun', 'sol'],
      ['moon', 'luna'],
    ]);
  });
});

describe('parseCsv', () => {
  it('handles quotes, commas and new lines inside cells', () => {
    assert.deepEqual(parseCsv('front,back\n"Hello, world","Line 1\nLine 2"\n"Say ""hi""",ok\n'), [
      ['front', 'back'],
      ['Hello, world', 'Line 1\nLine 2'],
      ['Say "hi"', 'ok'],
    ]);
  });

  it('detects semicolons (Excel in many countries)', () => {
    assert.deepEqual(parseCsv('a;b\r\n1,5;2'), [
      ['a', 'b'],
      ['1,5', '2'],
    ]);
  });
});
