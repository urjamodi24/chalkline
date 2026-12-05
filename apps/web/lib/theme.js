import { isImage } from '@chalkline/shared';

/**
 * How a quiz or deck looks: background, card colour, font and accent colour, plus (decks
 * only) a background for each side of a flashcard. Saved in the document's `meta` map under
 * `theme`, so it syncs like any other change.
 *
 * No theme means today's look, untouched. A theme is applied by <ThemeScope>, which turns it
 * into the CSS variables used in globals.css ("Quiz and deck themes").
 *
 * theme = {
 *   preset: 'classic' | 'dark' | 'chalkboard' | 'pastel' | 'paper' | 'custom',
 *   background: Background,   // the page behind everything
 *   surface: '#rrggbb',       // question cards, choices and game tiles
 *   font: 'sans' | 'serif' | 'rounded' | 'handwritten' | 'mono',
 *   accent: '#rrggbb',        // buttons, selected answers, links
 *   cardFront: Background,    // decks: the front of each flashcard
 *   cardBack: Background,     // decks: the back
 * }
 * Background = { type: 'solid' | 'gradient' | 'pattern' | 'image', color, gradient: [a, b],
 *                angle, pattern: 'dots' | 'grid' | 'lines', image: { src, alt }, dim }
 */

export const FONTS = [
  { id: 'sans', label: 'Clean', css: 'var(--font-inter), ui-sans-serif, system-ui, sans-serif' },
  { id: 'serif', label: 'Classic serif', css: 'var(--font-fraunces), Georgia, serif' },
  { id: 'rounded', label: 'Rounded', css: 'var(--font-nunito), ui-rounded, sans-serif' },
  { id: 'handwritten', label: 'Handwritten', css: 'var(--font-patrick-hand), cursive' },
  { id: 'mono', label: 'Typewriter', css: 'var(--font-geist-mono), ui-monospace, monospace' },
];
export const PATTERNS = ['dots', 'grid', 'lines'];
export const BACKGROUND_TYPES = ['solid', 'gradient', 'pattern', 'image'];

const solid = (color) => ({ type: 'solid', color });

export const PRESETS = {
  classic: {
    label: 'Classic',
    background: solid('#FAF8F5'),
    surface: '#FFFFFF',
    font: 'sans',
    accent: '#4F46E5',
    cardFront: solid('#FFFFFF'),
    cardBack: solid('#FFFFFF'),
  },
  dark: {
    label: 'Dark Mode',
    background: solid('#111827'),
    surface: '#1F2937',
    font: 'sans',
    accent: '#818CF8',
    cardFront: solid('#1F2937'),
    cardBack: solid('#273449'),
  },
  chalkboard: {
    label: 'Chalkboard',
    background: { type: 'pattern', color: '#1F3A2E', pattern: 'dots' },
    surface: '#27483A',
    font: 'handwritten',
    accent: '#FDE68A',
    cardFront: solid('#27483A'),
    cardBack: solid('#2F5444'),
  },
  pastel: {
    label: 'Pastel',
    background: { type: 'gradient', gradient: ['#E0E7FF', '#FCE7F3'], angle: 135 },
    surface: '#FFFFFF',
    font: 'rounded',
    accent: '#BE185D',
    cardFront: solid('#FFF7FB'),
    cardBack: solid('#F5F3FF'),
  },
  paper: {
    label: 'Paper',
    background: { type: 'pattern', color: '#FFFFFF', pattern: 'lines' },
    surface: '#FFFFFF',
    font: 'serif',
    accent: '#2563EB',
    cardFront: { type: 'pattern', color: '#FFFFFF', pattern: 'lines' },
    cardBack: solid('#FFFFFF'),
  },
};

// ---------- Colour ----------

const HEX = /^#[0-9a-f]{6}$/i;
const isHex = (v) => typeof v === 'string' && HEX.test(v);

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** WCAG relative luminance of a #rrggbb colour. */
export function luminance(hex) {
  const [r, g, b] = rgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two #rrggbb colours, from 1 to 21. */
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export const DARK_TEXT = '#1C1917';
export const LIGHT_TEXT = '#FFFFFF';

/** Black or white text, whichever is easier to read on this colour. */
export function readableOn(hex) {
  return contrast(hex, DARK_TEXT) >= contrast(hex, LIGHT_TEXT) ? DARK_TEXT : LIGHT_TEXT;
}

/** The colour halfway between two. */
export function mix(a, b) {
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x
    .map((c, i) =>
      Math.round((c + y[i]) / 2)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`.toUpperCase();
}

/** WCAG AA for normal text. Below this, the theme panel warns about the accent colour. */
export const AA = 4.5;

// ---------- Reading a saved theme ----------

const clamp = (n, lo, hi, fallback) =>
  Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;

/** A background with every field checked, falling back to `base` field by field. */
function cleanBackground(raw, base) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const type = BACKGROUND_TYPES.includes(r.type) ? r.type : base.type;
  const color = isHex(r.color) ? r.color : base.color || '#FFFFFF';
  const out = { type, color };
  if (type === 'gradient') {
    const g = Array.isArray(r.gradient) && r.gradient.length === 2 && r.gradient.every(isHex);
    out.gradient = g ? [...r.gradient] : base.gradient || [color, color];
    out.angle = clamp(r.angle, 0, 360, base.angle ?? 135);
  }
  if (type === 'pattern') {
    out.pattern = PATTERNS.includes(r.pattern) ? r.pattern : base.pattern || 'dots';
  }
  if (type === 'image') {
    // A picture that is missing or not allowed leaves a plain colour.
    if (!isImage(r.image)) return { type: 'solid', color };
    out.image = { src: r.image.src, alt: typeof r.image.alt === 'string' ? r.image.alt : '' };
    out.dim = clamp(r.dim, 0.3, 0.8, 0.45);
  }
  return out;
}

/**
 * A complete, checked theme from whatever was saved, or null for no theme (today's look).
 * Anything missing or not allowed comes from the theme's preset, or Classic.
 */
export function normalizeTheme(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const presetId = raw.preset in PRESETS ? raw.preset : 'classic';
  const base = PRESETS[presetId];
  return {
    preset: raw.preset === 'custom' ? 'custom' : presetId,
    background: cleanBackground(raw.background, base.background),
    surface: isHex(raw.surface) ? raw.surface : base.surface,
    font: FONTS.some((f) => f.id === raw.font) ? raw.font : base.font,
    accent: isHex(raw.accent) ? raw.accent : base.accent,
    cardFront: cleanBackground(raw.cardFront, base.cardFront),
    cardBack: cleanBackground(raw.cardBack, base.cardBack),
  };
}

/** A preset as a theme to save. */
export function presetTheme(id) {
  const { label, ...theme } = PRESETS[id] || PRESETS.classic;
  return normalizeTheme({ ...theme, preset: id in PRESETS ? id : 'classic' });
}

// ---------- Turning a theme into CSS ----------

/** The main colour of a background, for choosing its text colour. */
function baseColour(bg) {
  return bg.type === 'gradient' ? mix(bg.gradient[0], bg.gradient[1]) : bg.color;
}

/** Text colour for a background. Pictures are darkened, so their text is white. */
export function backgroundText(bg) {
  return bg.type === 'image' ? LIGHT_TEXT : readableOn(baseColour(bg));
}

/** A CSS url() for a checked picture src. Quotes and backslashes cannot end the string. */
const cssUrl = (src) => `url("${src.replace(/["\\\n\r]/g, (c) => encodeURIComponent(c))}")`;

/** The CSS `background` value for a background. */
export function backgroundCss(bg) {
  if (bg.type === 'gradient') {
    return `linear-gradient(${bg.angle}deg, ${bg.gradient[0]}, ${bg.gradient[1]})`;
  }
  if (bg.type === 'image') {
    const shade = `rgba(0, 0, 0, ${bg.dim})`;
    return `linear-gradient(${shade}, ${shade}), ${cssUrl(bg.image.src)} center / cover no-repeat, ${bg.color}`;
  }
  if (bg.type === 'pattern') {
    const ink = backgroundText(bg) === LIGHT_TEXT ? 'rgba(255,255,255,0.14)' : 'rgba(28,25,23,0.1)';
    if (bg.pattern === 'dots') {
      return `radial-gradient(${ink} 1.3px, transparent 1.6px) 0 0 / 18px 18px, ${bg.color}`;
    }
    if (bg.pattern === 'grid') {
      return `linear-gradient(${ink} 1px, transparent 1px) 0 0 / 24px 24px, linear-gradient(90deg, ${ink} 1px, transparent 1px) 0 0 / 24px 24px, ${bg.color}`;
    }
    return `repeating-linear-gradient(transparent 0 27px, ${ink} 27px 28px), ${bg.color}`;
  }
  return bg.color;
}

/** The CSS variables a theme sets on <ThemeScope>; globals.css reads them. */
export function themeVars(theme) {
  return {
    '--cl-bg': backgroundCss(theme.background),
    '--cl-text': backgroundText(theme.background),
    '--cl-surface': theme.surface,
    '--cl-surface-text': readableOn(theme.surface),
    '--cl-accent': theme.accent,
    '--cl-accent-text': readableOn(theme.accent),
    '--cl-font': (FONTS.find((f) => f.id === theme.font) || FONTS[0]).css,
    '--cl-front-bg': backgroundCss(theme.cardFront),
    '--cl-front-text': backgroundText(theme.cardFront),
    '--cl-back-bg': backgroundCss(theme.cardBack),
    '--cl-back-text': backgroundText(theme.cardBack),
  };
}

/** True when the accent is hard to read as text on the cards (below WCAG AA). */
export function accentTooFaint(theme) {
  return contrast(theme.accent, theme.surface) < AA;
}
