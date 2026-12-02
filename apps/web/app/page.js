import Link from 'next/link';
import AppHeader from '@/components/AppHeader';
import NewBoardButton from '@/components/NewBoardButton';

export default function Home() {
  return (
    <div className="min-h-dvh">
      <AppHeader />
      <main className="mx-auto flex max-w-3xl flex-col justify-center px-6 py-16">
        <h1 className="text-4xl font-semibold tracking-tight text-stone-900 sm:text-5xl">
          Teach on a shared whiteboard. Replay every stroke later.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-stone-600">
          Open a board, send the link, and draw together with live cursors. Every stroke is saved
          with its time, so students can watch the lesson build up again, then practise it with
          flashcards.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <NewBoardButton />
          <Link
            href="/decks"
            className="rounded-xl border border-stone-300 bg-white px-5 py-3 font-medium text-stone-700 shadow-sm hover:bg-stone-50"
          >
            Flashcards
          </Link>
          <span className="text-sm text-stone-500">No sign-up needed.</span>
        </div>
      </main>
    </div>
  );
}
