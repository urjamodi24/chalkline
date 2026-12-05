import BoardRoute from '@/components/BoardRoute';
import { shareMetadata } from '@/lib/shareMetadata';

export const metadata = shareMetadata(
  'Board · Chalkline',
  "You're invited to a live whiteboard. Open the link to draw together in real time.",
);

/** A board's URL is its share link: /b/<room id>. */
export default function BoardPage() {
  return <BoardRoute />;
}
