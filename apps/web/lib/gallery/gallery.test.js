import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_INLINE_IMAGE,
  MAX_INLINE_TOTAL,
  QUESTION_TYPES,
  boardAt,
  inlineImageSize,
  isImage,
  isValidQuestion,
  normalize,
  optionImage,
} from '@chalkline/shared';
import { accentTooFaint, normalizeTheme } from '../theme.js';
import { buildTemplate } from '../templates.js';
import { GALLERY, getTemplate, templateSize } from './index.js';

const quizzes = GALLERY.filter((t) => t.kind === 'quiz');
const decks = GALLERY.filter((t) => t.kind === 'deck');
const boards = GALLERY.filter((t) => t.kind === 'board');

describe('template gallery', () => {
  it('has unique template ids, each findable', () => {
    assert.equal(new Set(GALLERY.map((t) => t.id)).size, GALLERY.length);
    for (const t of GALLERY) assert.equal(getTemplate(t.id), t);
    assert.equal(getTemplate('nope'), null);
  });

  it('has the fields the gallery shows', () => {
    for (const t of GALLERY) {
      for (const field of ['title', 'subject', 'level', 'description']) {
        assert.ok(typeof t[field] === 'string' && t[field].length > 0, `${t.id}.${field}`);
      }
      assert.ok(['quiz', 'deck', 'board'].includes(t.kind), t.id);
      assert.ok(Array.isArray(t.howItsMade) && t.howItsMade.length > 0, `${t.id} has notes`);
    }
  });

  it('only has quiz questions that can be asked', () => {
    for (const t of quizzes) {
      const ids = t.content.questions.map((q) => q.id);
      assert.equal(new Set(ids).size, ids.length, `${t.id} question ids`);
      for (const q of t.content.questions) assert.ok(isValidQuestion(q), `${t.id}/${q.id}`);
      assert.equal(typeof t.content.settings.ignoreCase, 'boolean');
      assert.equal(typeof t.content.settings.ignoreAccents, 'boolean');
    }
  });

  it('uses every question type across the quiz templates', () => {
    const used = new Set(quizzes.flatMap((t) => t.content.questions.map((q) => q.type)));
    assert.deepEqual([...used].sort(), [...QUESTION_TYPES].sort());
  });

  it('has decks every game can use', () => {
    for (const t of decks) {
      const { cards } = t.content;
      assert.equal(new Set(cards.map((c) => c.id)).size, cards.length, `${t.id} card ids`);
      for (const c of cards) assert.ok(c.front.trim() && c.back.trim(), `${t.id}/${c.id}`);
      // The speed round needs at least four different answers.
      assert.ok(new Set(cards.map((c) => normalize(c.back))).size >= 4, t.id);
    }
  });

  it('builds every board layout', () => {
    for (const t of boards) {
      const marks = boardAt(buildTemplate(t.content.board, [0, 0], 'test', 1));
      assert.ok(marks.length > 0, t.id);
    }
  });

  it('points each "how it\'s made" note at something in the template', () => {
    for (const t of GALLERY) {
      const targets = new Set(
        t.kind === 'quiz'
          ? t.content.questions.map((q) => q.id)
          : t.kind === 'deck'
            ? t.content.cards.map((c) => c.id)
            : buildTemplate(t.content.board, [0, 0], 'test', 1).map((m) => m.tool),
      );
      for (const n of t.howItsMade) {
        assert.ok(n.target === null || targets.has(n.target), `${t.id}: ${n.target}`);
      }
    }
  });

  it('gives every quiz and deck a readable look', () => {
    for (const t of [...quizzes, ...decks]) {
      const theme = normalizeTheme(t.theme);
      assert.ok(theme, `${t.id} has a theme`);
      assert.equal(accentTooFaint(theme), false, `${t.id} accent`);
    }
  });

  it('only has pictures that can be copied into a quiz or deck', () => {
    const pictures = (t) =>
      t.kind === 'quiz'
        ? t.content.questions.flatMap((q) => [q.image, ...(q.options || []).map(optionImage)])
        : t.kind === 'deck'
          ? t.content.cards.flatMap((c) => [c.frontImage, c.backImage])
          : [];
    const all = GALLERY.flatMap((t) => pictures(t).filter(Boolean));
    assert.ok(all.length >= 10, 'some templates show pictures');
    for (const t of GALLERY) {
      for (const p of pictures(t).filter(Boolean)) {
        assert.ok(isImage(p), `${t.id}: valid picture`);
        assert.ok(p.alt && p.alt.length > 3, `${t.id}: picture has a description`);
        assert.ok(inlineImageSize(p) <= MAX_INLINE_IMAGE, `${t.id}: picture size`);
      }
      assert.ok(inlineImageSize([t.content, t.theme]) <= MAX_INLINE_TOTAL, `${t.id}: total`);
    }
  });

  it('describes sizes for quizzes and decks only', () => {
    assert.equal(templateSize(getTemplate('spanish-verbs')), '7 questions');
    assert.equal(templateSize(getTemplate('biology-cell')), '10 cards');
    assert.equal(templateSize(getTemplate('mind-map')), null);
  });
});
