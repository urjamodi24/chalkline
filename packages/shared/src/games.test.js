import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_WRONG,
  categoriesOf,
  checkSorting,
  foldLetter,
  hangmanState,
  isGuessable,
  isPair,
  memoryTiles,
  sortingRound,
} from './index.js';

/** A repeatable random source. */
function seeded(n = 1) {
  return () => {
    n = (n * 16807) % 2147483647;
    return (n - 1) / 2147483646;
  };
}

const cards = Array.from({ length: 10 }, (_, i) => ({
  id: `c${i}`,
  front: `F${i}`,
  back: `B${i}`,
}));

describe('Memory Flip', () => {
  it('makes a front and a back tile for each chosen card', () => {
    const tiles = memoryTiles(cards, 6, seeded());
    assert.equal(tiles.length, 12);
    assert.equal(new Set(tiles.map((t) => t.key)).size, 12);
    const byCard = Object.groupBy(tiles, (t) => t.cardId);
    assert.equal(Object.keys(byCard).length, 6);
    for (const pair of Object.values(byCard)) {
      assert.deepEqual(pair.map((t) => t.side).sort(), ['back', 'front']);
    }
  });

  it('uses every card when there are fewer than asked for', () => {
    assert.equal(memoryTiles(cards.slice(0, 3), 6, seeded()).length, 6);
  });

  it('matches only the two sides of one card', () => {
    const f = { cardId: 'a', side: 'front' };
    assert.equal(isPair(f, { cardId: 'a', side: 'back' }), true);
    assert.equal(isPair(f, { cardId: 'a', side: 'front' }), false);
    assert.equal(isPair(f, { cardId: 'b', side: 'back' }), false);
    assert.equal(isPair(f, null), false);
  });
});

describe('Hangman', () => {
  it('only uses short terms with letters', () => {
    assert.equal(isGuessable('Mitochondria'), true);
    assert.equal(isGuessable('cell wall'), true);
    assert.equal(isGuessable('the cell wall'), false);
    assert.equal(isGuessable('42'), false);
    assert.equal(isGuessable(''), false);
    assert.equal(isGuessable('x'.repeat(31)), false);
  });

  it('shows guessed letters and anything that is not a letter', () => {
    const s = hangmanState('Hello-world', ['l', 'o']);
    assert.deepEqual(s.mask.map((c) => c ?? '_').join(''), '__llo-_o_l_');
    assert.equal(s.wrong, 0);
    assert.equal(s.solved, false);
  });

  it('ignores accents and capitals', () => {
    assert.equal(foldLetter('É'), 'e');
    const s = hangmanState('Café', ['C', 'a', 'f', 'e']);
    assert.equal(s.solved, true);
    assert.deepEqual(s.mask, ['C', 'a', 'f', 'é']);
  });

  it('is lost after too many wrong letters', () => {
    const wrong = ['q', 'w', 'x', 'z', 'j', 'k'];
    assert.equal(wrong.length, MAX_WRONG);
    const s = hangmanState('cat', wrong);
    assert.equal(s.wrong, MAX_WRONG);
    assert.deepEqual(s.wrongLetters, wrong);
    assert.equal(s.lost, true);
    assert.equal(hangmanState('cat', ['c', 'a', 't', ...wrong]).lost, false);
  });
});

describe('Sorting', () => {
  const animals = [
    { id: 'dog', category: 'Mammals' },
    { id: 'cat', category: 'mammals ' },
    { id: 'whale', category: 'Mammals' },
    { id: 'snake', category: 'Reptiles' },
    { id: 'lizard', category: 'Reptiles' },
    { id: 'frog', category: 'Amphibians' },
    { id: 'rock' },
  ];

  it('lists categories once each, ignoring case and spaces', () => {
    assert.deepEqual(categoriesOf(animals), ['Mammals', 'Reptiles', 'Amphibians']);
  });

  it('puts every category in a round, and never cards without one', () => {
    for (let n = 1; n < 20; n++) {
      const round = sortingRound(animals, 4, seeded(n));
      assert.equal(round.length, 4);
      assert.deepEqual(categoriesOf(round).length, 3);
      assert.equal(
        round.some((c) => c.id === 'rock'),
        false,
      );
    }
  });

  it('marks each card against its category', () => {
    const round = animals.slice(0, 4);
    const result = checkSorting(round, {
      dog: 'mammals',
      cat: 'Mammals',
      whale: 'Reptiles',
      snake: 'Reptiles',
    });
    assert.deepEqual(result, { right: 3, total: 4, wrong: ['whale'] });
    assert.equal(checkSorting(round, {}).right, 0);
  });
});
