'use client';

import { Layers } from 'lucide-react';
import RoomList from './RoomList';

/** Lists the decks this person has made or opened, and starts new ones. */
export default function DecksHome() {
  return (
    <RoomList
      kind="deck"
      heading="Flashcards"
      intro="Make a deck, share its link with a student, and study with spaced repetition."
      Icon={Layers}
      empty="No decks yet. Start one, or open a deck link someone shared with you."
    />
  );
}
