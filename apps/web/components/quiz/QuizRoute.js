'use client';

import { useParams } from 'next/navigation';
import AppHeader from '../AppHeader';
import QuizBuilder from './QuizBuilder';
import TakeQuiz from './TakeQuiz';
import HostLive from './HostLive';
import StudentLive from './StudentLive';
import PrivateNotice from '../PrivateNotice';
import { isValidRoomId } from '@/lib/syncApi';

const SCREENS = { edit: QuizBuilder, take: TakeQuiz, host: HostLive, live: StudentLive };

/** Reads the quiz id from the URL and shows the builder, homework, or a live screen. */
export default function QuizRoute({ mode = 'edit' }) {
  const { quizId } = useParams();
  const Screen = SCREENS[mode];
  if (!isValidRoomId(quizId)) return <PrivateNotice what="quiz" reason="invalid" />;
  return (
    <div className="min-h-dvh">
      <AppHeader />
      <Screen key={quizId} quizId={quizId} />
    </div>
  );
}
