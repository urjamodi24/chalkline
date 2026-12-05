'use client';

import { ClipboardList } from 'lucide-react';
import RoomList from '../RoomList';

/** Lists the quizzes this person has made or opened, and starts new ones. */
export default function QuizzesHome() {
  return (
    <RoomList
      kind="quiz"
      heading="Quizzes"
      intro="Build a quiz, run it live in a lesson, or send it as homework with a due date."
      Icon={ClipboardList}
      empty="No quizzes yet."
    />
  );
}
