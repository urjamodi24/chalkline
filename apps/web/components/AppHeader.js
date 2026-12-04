import Link from 'next/link';
import { LogoMark } from './TopBar';
import AccountButton from './AccountButton';

/** Header for the pages outside the board: logo, the main sections and the account menu. */
export default function AppHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-cream/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2" aria-label="Chalkline home">
          <LogoMark />
          <span className="hidden font-semibold tracking-tight text-ink sm:inline">Chalkline</span>
        </Link>
        <nav className="flex items-center gap-0.5 overflow-x-auto text-14 font-medium text-ink-soft sm:gap-1">
          <Link
            href="/boards"
            className="rounded-control px-2.5 py-2 transition-colors hover:bg-stone-100 hover:text-ink sm:px-3"
          >
            Boards
          </Link>
          <Link
            href="/decks"
            className="rounded-control px-2.5 py-2 transition-colors hover:bg-stone-100 hover:text-ink sm:px-3"
          >
            Flashcards
          </Link>
          <Link
            href="/quizzes"
            className="rounded-control px-2.5 py-2 transition-colors hover:bg-stone-100 hover:text-ink sm:px-3"
          >
            Quizzes
          </Link>
          <Link
            href="/dashboard"
            className="rounded-control px-2.5 py-2 transition-colors hover:bg-stone-100 hover:text-ink sm:px-3"
          >
            Progress
          </Link>
          <span className="ml-2">
            <AccountButton />
          </span>
        </nav>
      </div>
    </header>
  );
}
