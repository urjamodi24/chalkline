import AppHeader from '@/components/AppHeader';
import QuizzesHome from '@/components/quiz/QuizzesHome';

export const metadata = { title: 'Quizzes · Chalkline' };

export default function QuizzesPage() {
  return (
    <div className="min-h-dvh">
      <AppHeader />
      <QuizzesHome />
    </div>
  );
}
