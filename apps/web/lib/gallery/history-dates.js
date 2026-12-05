/** Flashcards: dates that anchor a world history timeline. */
import { presetTheme } from '../theme.js';

const template = {
  id: 'history-dates',
  kind: 'deck',
  title: 'Key Historical Dates',
  subject: 'History',
  level: 'Intermediate',
  description: 'Ten events from 1215 to 2007 to hang the rest of history on.',
  theme: presetTheme('paper'),
  content: {
    cards: [
      { id: 'magna-carta', front: 'Magna Carta is sealed', back: '1215' },
      { id: 'printing', front: 'Gutenberg builds his printing press', back: '1440' },
      { id: 'columbus', front: 'Columbus reaches the Americas', back: '1492' },
      { id: 'french-rev', front: 'The French Revolution begins', back: '1789' },
      { id: 'flight', front: 'First powered flight', back: '1903' },
      { id: 'ww2', front: 'World War II ends', back: '1945' },
      { id: 'india', front: 'India becomes independent', back: '1947' },
      { id: 'moon', front: 'First people walk on the Moon', back: '1969' },
      { id: 'berlin', front: 'The Berlin Wall falls', back: '1989' },
      { id: 'iphone', front: 'The first iPhone goes on sale', back: '2007' },
    ],
  },
  howItsMade: [
    {
      target: null,
      text: 'The cards are in date order, so reading the deck top to bottom is a timeline.',
    },
    {
      target: 'printing',
      text: 'The event is on the front and the year on the back. Flip the deck in your head by saying the event when you see the year.',
    },
  ],
};

export default template;
