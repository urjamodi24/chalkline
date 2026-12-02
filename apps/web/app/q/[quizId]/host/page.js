import QuizRoute from '@/components/quiz/QuizRoute';

export const metadata = { title: 'Quiz · Chalkline' };

export default function Page() {
  return <QuizRoute mode="host" />;
}
