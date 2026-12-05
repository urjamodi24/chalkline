'use client';

import { useParams } from 'next/navigation';
import Board from './Board';
import PrivateNotice from './PrivateNotice';
import { isValidRoomId } from '@/lib/syncApi';

/** Reads the room id from the URL and opens that board. */
export default function BoardRoute() {
  const { roomId } = useParams();
  if (!isValidRoomId(roomId)) return <PrivateNotice what="board" reason="invalid" />;
  return <Board key={roomId} roomId={roomId} />;
}
