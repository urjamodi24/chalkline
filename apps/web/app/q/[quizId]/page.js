import QuizRoute from '@/components/quiz/QuizRoute';

export const metadata = { title: 'Quiz · Chalkline' };

/** A quiz's URL is its share link for editing: /q/<quiz id>. */
export default function Page() {
  return <QuizRoute mode="edit" />;
}
