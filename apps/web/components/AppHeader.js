import Link from 'next/link';
import { LogoMark } from './TopBar';
import AccountButton from './AccountButton';

/** Header for the pages outside the board: logo, the main sections and the account menu. */
export default function AppHeader() {
  return (
    <header className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-6 py-5">
      <Link href="/" className="flex items-center gap-2" aria-label="Chalkline home">
        <LogoMark />
        <span className="font-semibold tracking-tight text-stone-900">Chalkline</span>
      </Link>
      <nav className="flex items-center gap-1 text-sm font-medium text-stone-600">
        <Link href="/boards" className="rounded-lg px-3 py-2 hover:bg-stone-100">
          Boards
        </Link>
        <Link href="/decks" className="rounded-lg px-3 py-2 hover:bg-stone-100">
          Flashcards
        </Link>
        <Link href="/quizzes" className="rounded-lg px-3 py-2 hover:bg-stone-100">
          Quizzes
        </Link>
        <Link href="/dashboard" className="rounded-lg px-3 py-2 hover:bg-stone-100">
          Progress
        </Link>
        <span className="ml-2">
          <AccountButton />
        </span>
      </nav>
    </header>
  );
}
