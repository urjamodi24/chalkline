import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AA,
  DARK_TEXT,
  LIGHT_TEXT,
  PRESETS,
  accentTooFaint,
  backgroundCss,
  contrast,
  normalizeTheme,
  presetTheme,
  readableOn,
  themeVars,
} from './theme.js';

const URL = 'https://x.supabase.co/storage/v1/object/public/media/u/bg.webp';

describe('colour contrast', () => {
  it('matches the WCAG numbers', () => {
    assert.equal(Math.round(contrast('#000000', '#FFFFFF')), 21);
    assert.equal(contrast('#4F46E5', '#4F46E5'), 1);
    assert.ok(contrast('#4F46E5', '#FFFFFF') > AA);
  });

  it('picks readable text', () => {
    assert.equal(readableOn('#FFFFFF'), DARK_TEXT);
    assert.equal(readableOn('#111827'), LIGHT_TEXT);
    assert.equal(readableOn('#FDE68A'), DARK_TEXT);
  });
});

describe('themes', () => {
  it('means no theme when nothing is saved', () => {
    assert.equal(normalizeTheme(undefined), null);
    assert.equal(normalizeTheme('dark'), null);
  });

  it('has presets whose accent is readable on their cards', () => {
    for (const id of Object.keys(PRESETS)) {
      const t = presetTheme(id);
      assert.equal(t.preset, id);
      assert.equal(accentTooFaint(t), false, id);
      assert.deepEqual(normalizeTheme(t), t, `${id} survives a save and load`);
    }
  });

  it('falls back field by field to the preset', () => {
    const t = normalizeTheme({ preset: 'dark', accent: 'red', font: 'comic', surface: '#123456' });
    assert.equal(t.accent, PRESETS.dark.accent);
    assert.equal(t.font, 'sans');
    assert.equal(t.surface, '#123456');
    assert.equal(normalizeTheme({ preset: 'nope' }).preset, 'classic');
    assert.equal(normalizeTheme({ preset: 'custom' }).preset, 'custom');
  });

  it('only allows checked pictures as a background', () => {
    const ok = normalizeTheme({ background: { type: 'image', image: { src: URL }, dim: 5 } });
    assert.equal(ok.background.type, 'image');
    assert.equal(ok.background.dim, 0.8);
    const bad = normalizeTheme({
      background: { type: 'image', color: '#000000', image: { src: 'javascript:alert(1)' } },
    });
    assert.deepEqual(bad.background, { type: 'solid', color: '#000000' });
  });

  it('makes CSS that cannot break out of its value', () => {
    assert.equal(backgroundCss({ type: 'solid', color: '#FFFFFF' }), '#FFFFFF');
    assert.match(
      backgroundCss({ type: 'gradient', gradient: ['#000000', '#FFFFFF'], angle: 90 }),
      /^linear-gradient\(90deg, #000000, #FFFFFF\)$/,
    );
    const css = backgroundCss({
      type: 'image',
      color: '#000000',
      dim: 0.5,
      image: { src: 'https://x.com/a").bad{' },
    });
    assert.ok(css.includes('url("https://x.com/a%22).bad{")'));
    assert.ok(!/url\("[^"]*"\)[^,]*"/.test(css));
  });

  it('sets every variable the stylesheet reads', () => {
    const vars = themeVars(presetTheme('chalkboard'));
    for (const name of [
      '--cl-bg',
      '--cl-text',
      '--cl-surface',
      '--cl-surface-text',
      '--cl-accent',
    ]) {
      assert.ok(vars[name], name);
    }
    assert.equal(vars['--cl-text'], LIGHT_TEXT);
    assert.match(vars['--cl-font'], /patrick-hand/);
  });
});
