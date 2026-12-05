import DeckRoute from '@/components/DeckRoute';
import { shareMetadata } from '@/lib/shareMetadata';

export const metadata = shareMetadata(
  'Deck · Chalkline',
  'A shared flashcard deck on Chalkline. Open it to view, edit and study the cards.',
);

/** A deck's URL is its share link: /d/<deck id>. */
export default function DeckPage() {
  return <DeckRoute />;
}
