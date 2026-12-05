import Link from 'next/link';
import { LogoMark } from './TopBar';
import AccountButton from './AccountButton';

const LINKS = [
  { href: '/boards', label: 'Boards' },
  { href: '/decks', label: 'Flashcards', short: 'Cards' },
  { href: '/quizzes', label: 'Quizzes' },
  { href: '/templates', label: 'Templates' },
  { href: '/dashboard', label: 'Progress' },
];

/**
 * Header for the pages outside the board: logo, the main sections and the account menu.
 * The account button sits outside the scrolling list, so "Sign in" is always on screen.
 */
export default function AppHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-cream/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center gap-2 px-3 sm:gap-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="Chalkline home">
          <LogoMark />
          <span className="hidden font-semibold tracking-tight text-ink sm:inline">Chalkline</span>
        </Link>
        <nav
          aria-label="Main"
          className="flex min-w-0 flex-1 items-center justify-end overflow-x-auto text-[13px] font-medium text-ink-soft [scrollbar-width:none] sm:gap-1 sm:text-14"
        >
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="shrink-0 rounded-control px-1.5 py-2 transition-colors hover:bg-stone-100 hover:text-ink sm:px-3"
            >
              {l.short ? (
                <>
                  <span className="sm:hidden">{l.short}</span>
                  <span className="hidden sm:inline">{l.label}</span>
                </>
              ) : (
                l.label
              )}
            </Link>
          ))}
        </nav>
        <div className="shrink-0">
          <AccountButton />
        </div>
      </div>
    </header>
  );
}
