import QuizRoute from '@/components/quiz/QuizRoute';
import { shareMetadata } from '@/lib/shareMetadata';

export const metadata = shareMetadata(
  'Quiz · Chalkline',
  'A quiz on Chalkline. Open the link to view and edit the questions.',
);

/** A quiz's URL is its share link for editing: /q/<quiz id>. */
export default function Page() {
  return <QuizRoute mode="edit" />;
}
