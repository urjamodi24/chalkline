'use client';

import { useParams } from 'next/navigation';
import AppHeader from './AppHeader';
import DeckEditor from './DeckEditor';
import StudySession from './StudySession';

/** Reads the deck id from the URL and shows the editor or the study screen. */
export default function DeckRoute({ study = false }) {
  const { deckId } = useParams();
  return (
    <div className="min-h-dvh">
      <AppHeader />
      {study ? (
        <StudySession key={deckId} deckId={deckId} />
      ) : (
        <DeckEditor key={deckId} deckId={deckId} />
      )}
    </div>
  );
}
