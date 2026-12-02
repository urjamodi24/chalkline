'use client';

import { useParams } from 'next/navigation';
import Board from './Board';

/** Reads the room id from the URL and opens that board. */
export default function BoardRoute() {
  const { roomId } = useParams();
  return <Board key={roomId} roomId={roomId} />;
}
