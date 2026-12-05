/** Flashcards: the harder times tables. */
import { presetTheme } from '../theme.js';
import { DOTS } from './pictures.js';

const template = {
  id: 'times-tables',
  kind: 'deck',
  title: 'Times Tables 6 to 9',
  subject: 'Maths',
  level: 'Beginner',
  description: 'The ten multiplication facts most students find hardest.',
  theme: presetTheme('dark'),
  content: {
    cards: [
      {
        id: '6x6',
        front: '6 × 6',
        back: '36',
        frontImage: { src: DOTS['6x6'], alt: '6 rows of 6 dots' },
      },
      {
        id: '6x7',
        front: '6 × 7',
        back: '42',
        frontImage: { src: DOTS['6x7'], alt: '6 rows of 7 dots' },
      },
      {
        id: '6x8',
        front: '6 × 8',
        back: '48',
        frontImage: { src: DOTS['6x8'], alt: '6 rows of 8 dots' },
      },
      {
        id: '6x9',
        front: '6 × 9',
        back: '54',
        frontImage: { src: DOTS['6x9'], alt: '6 rows of 9 dots' },
      },
      {
        id: '7x7',
        front: '7 × 7',
        back: '49',
        frontImage: { src: DOTS['7x7'], alt: '7 rows of 7 dots' },
      },
      {
        id: '7x8',
        front: '7 × 8',
        back: '56',
        frontImage: { src: DOTS['7x8'], alt: '7 rows of 8 dots' },
      },
      {
        id: '7x9',
        front: '7 × 9',
        back: '63',
        frontImage: { src: DOTS['7x9'], alt: '7 rows of 9 dots' },
      },
      {
        id: '8x8',
        front: '8 × 8',
        back: '64',
        frontImage: { src: DOTS['8x8'], alt: '8 rows of 8 dots' },
      },
      {
        id: '8x9',
        front: '8 × 9',
        back: '72',
        frontImage: { src: DOTS['8x9'], alt: '8 rows of 9 dots' },
      },
      {
        id: '9x9',
        front: '9 × 9',
        back: '81',
        frontImage: { src: DOTS['9x9'], alt: '9 rows of 9 dots' },
      },
    ],
  },
  howItsMade: [
    {
      target: null,
      text: 'Answers are plain numbers, so Fill the gap and the speed round mark them exactly.',
    },
    {
      target: '6x6',
      text: 'Each fact appears once (no 7 × 6 as well as 6 × 7), so every answer is different. The speed round needs that.',
    },
    {
      target: '6x7',
      text: 'Each front has a picture of the fact as rows of dots, so students can count if they are stuck. Add a picture to either side of a card with "Add picture".',
    },
  ],
};

export default template;
