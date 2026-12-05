import QuizRoute from '@/components/quiz/QuizRoute';
import { shareMetadata } from '@/lib/shareMetadata';

export const metadata = shareMetadata(
  'Quiz · Chalkline',
  "You've been sent a quiz on Chalkline. Open the link to answer it and get your score.",
);

export default function Page() {
  return <QuizRoute mode="take" />;
}
