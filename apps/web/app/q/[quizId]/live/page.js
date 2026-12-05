import QuizRoute from '@/components/quiz/QuizRoute';
import { shareMetadata } from '@/lib/shareMetadata';

export const metadata = shareMetadata(
  'Live quiz · Chalkline',
  'Join a live quiz on Chalkline. Answer each question as your tutor shows it.',
);

export default function Page() {
  return <QuizRoute mode="live" />;
}
