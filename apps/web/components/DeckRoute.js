'use client';

import { useParams } from 'next/navigation';
import AppHeader from './AppHeader';
import DeckEditor from './DeckEditor';
import StudySession from './StudySession';
import DeckGames from './games/DeckGames';
import PrivateNotice from './PrivateNotice';
import { isValidRoomId } from '@/lib/syncApi';

/** Reads the deck id from the URL and shows the editor or the study screen. */
export default function DeckRoute({ study = false, games = false }) {
  const { deckId } = useParams();
  if (!isValidRoomId(deckId)) return <PrivateNotice what="deck" reason="invalid" />;
  return (
    <div className="min-h-dvh">
      <AppHeader />
      {games ? (
        <DeckGames key={deckId} deckId={deckId} />
      ) : study ? (
        <StudySession key={deckId} deckId={deckId} />
      ) : (
        <DeckEditor key={deckId} deckId={deckId} />
      )}
    </div>
  );
}
