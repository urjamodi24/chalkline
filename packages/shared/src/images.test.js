import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_INLINE_IMAGE,
  gradeQuestion,
  inlineImageSize,
  isImage,
  isImageSrc,
  isValidQuestion,
  optionImage,
  optionText,
  withOptionImage,
  withOptionText,
} from './index.js';

const PIXEL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
const URL = 'https://example.supabase.co/storage/v1/object/public/media/u1/a.webp';

describe('image sources', () => {
  it('accepts https URLs and small picture data URLs', () => {
    assert.equal(isImageSrc(URL), true);
    assert.equal(isImageSrc(PIXEL), true);
    assert.equal(isImageSrc('data:image/webp;base64,AAAA'), true);
  });

  it('refuses anything that could run code or is too big', () => {
    assert.equal(isImageSrc('javascript:alert(1)'), false);
    assert.equal(isImageSrc('http://example.com/a.png'), false);
    assert.equal(isImageSrc('data:image/svg+xml;base64,PHN2Zz4='), false);
    assert.equal(isImageSrc('data:text/html;base64,PGI+'), false);
    assert.equal(isImageSrc('data:image/png;base64,<script>'), false);
    assert.equal(isImageSrc(`data:image/png;base64,${'A'.repeat(MAX_INLINE_IMAGE)}`), false);
    assert.equal(isImageSrc(`https://x.com/${'a'.repeat(2000)}`), false);
    assert.equal(isImageSrc(null), false);
  });

  it('checks the alt text', () => {
    assert.equal(isImage({ src: URL, alt: 'A cell' }), true);
    assert.equal(isImage({ src: URL }), true);
    assert.equal(isImage({ src: URL, alt: 'x'.repeat(301) }), false);
    assert.equal(isImage({ src: 'nope', alt: '' }), false);
  });
});

describe('options with pictures', () => {
  const image = { src: URL, alt: 'Mars' };

  it('reads text and pictures from either kind of option', () => {
    assert.equal(optionText('Mars'), 'Mars');
    assert.equal(optionText({ text: 'Mars', image }), 'Mars');
    assert.equal(optionImage('Mars'), null);
    assert.deepEqual(optionImage({ text: '', image }), image);
  });

  it('stays plain text while there is no picture', () => {
    assert.equal(withOptionText('Mars', 'Venus'), 'Venus');
    assert.deepEqual(withOptionText({ text: 'Mars', image }, 'Venus'), { text: 'Venus', image });
    assert.deepEqual(withOptionImage('Mars', image), { text: 'Mars', image });
    assert.equal(withOptionImage({ text: 'Mars', image }, null), 'Mars');
  });

  it('allows pictures on questions and options, and marks them as before', () => {
    const mcq = {
      id: 'q',
      type: 'mcq',
      prompt: 'Which planet is this?',
      image,
      options: ['Venus', { text: 'Mars', image }, { text: '', image }],
      answer: 1,
    };
    assert.equal(isValidQuestion(mcq), true);
    assert.deepEqual(gradeQuestion(mcq, 1), { correct: true, score: 1 });
    assert.equal(isValidQuestion({ ...mcq, image: { src: 'javascript:x' } }), false);
    assert.equal(
      isValidQuestion({ ...mcq, options: ['a', { text: 'b', image: { src: 'x' } }] }),
      false,
    );

    const multi = {
      id: 'm',
      type: 'multi',
      prompt: '',
      options: [{ text: 'a', image }, 'b'],
      answers: [0],
    };
    assert.equal(isValidQuestion(multi), true);
    assert.equal(isValidQuestion({ id: 'g', type: 'gap', prompt: '', image, answer: 'x' }), true);
  });

  it('keeps old quizzes with plain text options valid', () => {
    const old = { id: 'q', type: 'mcq', prompt: '2 + 2', options: ['3', '4'], answer: 1 };
    assert.equal(isValidQuestion(old), true);
  });
});

describe('inline image size', () => {
  it('adds up data URLs anywhere in a quiz or deck', () => {
    const deck = { a: { front: 'x', frontImage: { src: PIXEL } }, b: { backImage: { src: URL } } };
    assert.equal(inlineImageSize(deck), PIXEL.length);
    assert.equal(inlineImageSize([PIXEL, PIXEL, 'text']), PIXEL.length * 2);
    assert.equal(inlineImageSize(null), 0);
  });
});
