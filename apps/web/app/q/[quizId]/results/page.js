import QuizRoute from '@/components/quiz/QuizRoute';

export const metadata = { title: 'Quiz results · Chalkline' };

export default function Page() {
  return <QuizRoute mode="results" />;
}
