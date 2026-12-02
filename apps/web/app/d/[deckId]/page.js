import DeckRoute from '@/components/DeckRoute';

export const metadata = { title: 'Deck · Chalkline' };

/** A deck's URL is its share link: /d/<deck id>. */
export default function DeckPage() {
  return <DeckRoute />;
}
