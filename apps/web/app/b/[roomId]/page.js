import BoardRoute from '@/components/BoardRoute';

export const metadata = { title: 'Board · Chalkline' };

/** A board's URL is its share link: /b/<room id>. */
export default function BoardPage() {
  return <BoardRoute />;
}
