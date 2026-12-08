'use client';

import { useEffect } from 'react';
import 'driver.js/dist/driver.css';
import { updateProfile, useAuth } from './auth';

/**
 * Short guided tours, shown once: the first time someone opens a board, a deck and a quiz
 * they are making. Closing a tour at any step counts as done. Done tours are kept in this
 * browser, and in profiles.tours_done for signed-in people (migration 0009), so they do not
 * come back on another device. "Take the tour again" in Help replays one.
 *
 * Steps point at elements by selector; steps whose element is not on screen (for example on
 * a phone, where some buttons are hidden) are left out, so a tour never points at nothing.
 * Uses Driver.js (MIT, no dependencies), loaded only when a tour starts.
 */

/** @typedef {{ element?: string, title: string, description: string }} TourStep */

/** @type {Record<string, TourStep[]>} */
export const TOURS = {
  board: [
    {
      title: 'Welcome to your board',
      description:
        'This is an endless whiteboard. Everyone with the link draws on it with you, live.',
    },
    {
      element: '[aria-label="Drawing tools"]',
      title: 'Your tools',
      description:
        'Pen, eraser, shapes, text, sticky notes and mind maps. Drag with two fingers, or hold Space and drag, to move around.',
    },
    {
      element: '[data-testid="tool-pen"]',
      title: 'Draw',
      description: 'Pick the pen (or press P) and draw with your mouse, pen or finger.',
    },
    {
      element: '[data-testid="color-button"]',
      title: 'Colour and thickness',
      description: 'Change the ink colour and how thick the line is.',
    },
    {
      element: '[data-testid="share"]',
      title: 'Invite people',
      description: 'Copy the link and send it. Students can join without an account.',
    },
    {
      element: '[data-testid="replay-toggle"]',
      title: 'Replay the lesson',
      description: 'Watch everything that was drawn, stroke by stroke, from the start.',
    },
  ],
  deck: [
    {
      element: '[data-testid="deck-title"]',
      title: 'Your new deck',
      description: 'Give it a name. Anyone with the link can study it.',
    },
    {
      element: '[data-tour="deck-add"]',
      title: 'Add cards',
      description:
        'Type the front and the back, then press Enter. Cards can have pictures, and a category for the Sorting game.',
    },
    {
      element: '[data-testid="import-cards"]',
      title: 'Or import them',
      description: 'Paste a list, or choose a Word, PDF or CSV file of questions and answers.',
    },
    {
      element: '[data-testid="study"]',
      title: 'Study',
      description:
        'Flip each card and say how well you knew it. Cards you find hard come back sooner.',
    },
  ],
  quiz: [
    {
      element: '[data-testid="quiz-title"]',
      title: 'Your new quiz',
      description: 'Give it a name, then add questions.',
    },
    {
      element: '[data-tour="quiz-add"]',
      title: 'Add questions',
      description:
        'Multiple choice, true or false, fill the gap, matching and more. Each is marked for you.',
    },
    {
      element: '[data-testid="copy-homework"]',
      title: 'Set it as homework',
      description: 'Copy a link for students to do it in their own time, with a due date.',
    },
    {
      element: '[data-testid="run-live"]',
      title: 'Or run it live',
      description: 'Everyone answers together and you see their answers as they come in.',
    },
  ],
};

const KEY = 'chalkline:tours-done';
/** Set to "on" to show tours in automated browsers (the tour's own tests do). */
const FORCE = 'chalkline:tours';

function doneHere() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
}

function markDone(name, profile) {
  const here = doneHere();
  if (!here.includes(name)) localStorage.setItem(KEY, JSON.stringify([...here, name]));
  const saved = profile?.tours_done;
  // Only once migration 0009 has added the column.
  if (Array.isArray(saved) && !saved.includes(name)) {
    updateProfile({ tours_done: [...saved, name] });
  }
}

function visible(selector) {
  const el = document.querySelector(selector);
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

let running = null;

/**
 * Starts a tour now.
 * @param {keyof typeof TOURS} name
 * @param {{ profile?: object | null }} [opts]
 */
export async function startTour(name, { profile = null } = {}) {
  if (running) return;
  const steps = TOURS[name]
    .filter((s) => !s.element || visible(s.element))
    .map((s) => ({
      ...(s.element ? { element: s.element } : {}),
      popover: { title: s.title, description: s.description },
    }));
  if (!steps.length) return;
  running = name;
  const { driver } = await import('driver.js');
  const tour = driver({
    steps,
    showProgress: steps.length > 1,
    progressText: '{{current}} of {{total}}',
    nextBtnText: 'Next',
    prevBtnText: 'Back',
    doneBtnText: 'Done',
    popoverClass: 'chalkline-tour',
    overlayClickBehavior: 'none',
    stagePadding: 6,
    stageRadius: 14,
    onPopoverRender: (popover) => {
      // A clear way out on every step, besides the small ×.
      const skip = document.createElement('button');
      skip.type = 'button';
      skip.textContent = 'Skip tour';
      skip.className = 'chalkline-tour-skip';
      skip.dataset.testid = 'tour-skip';
      skip.addEventListener('click', () => tour.destroy());
      popover.footerButtons.prepend(skip);
      popover.wrapper.dataset.testid = 'tour';
    },
    onDestroyed: () => {
      running = null;
      markDone(name, profile);
    },
  });
  tour.drive();
}

/**
 * Shows a tour the first time, once the page is `ready`.
 * @param {keyof typeof TOURS} name
 * @param {boolean} ready  the elements the tour points at are on screen
 */
export function useFirstTour(name, ready) {
  const { status, profile } = useAuth();
  const authReady = status !== 'loading' && (status !== 'signedIn' || profile !== null);
  useEffect(() => {
    if (!ready || !authReady) return;
    // Automated browsers (tests) do not get tours unless asked, so they can click freely.
    if (navigator.webdriver && localStorage.getItem(FORCE) !== 'on') return;
    if (doneHere().includes(name)) return;
    if (Array.isArray(profile?.tours_done) && profile.tours_done.includes(name)) {
      markDone(name, profile); // done on another device: remember it here too
      return;
    }
    // Let the page settle (fonts, the toolbar's layout) before measuring.
    const t = setTimeout(() => startTour(name, { profile }), 600);
    return () => clearTimeout(t);
  }, [name, ready, authReady, profile]);
}
