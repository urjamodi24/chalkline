import Link from 'next/link';
import { LogoMark } from './TopBar';
import AccountButton from './AccountButton';
import PhoneMenu from './PhoneMenu';
import NewSharedBadge from './NewSharedBadge';

const LINKS = [
  { href: '/boards', label: 'Boards' },
  { href: '/decks', label: 'Flashcards' },
  { href: '/quizzes', label: 'Quizzes' },
  { href: '/templates', label: 'Templates' },
  { href: '/dashboard', label: 'Progress' },
];

const linkClass =
  'shrink-0 rounded-control px-3 py-2 transition-colors hover:bg-stone-100 hover:text-ink';

/**
 * Header for the pages outside the board: logo, the main sections and the account menu.
 * On phones the sections go in a menu, so none of them is cut off.
 */
export default function AppHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-cream/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center gap-2 px-3 sm:gap-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="Chalkline home">
          <LogoMark />
          <span className="font-semibold tracking-tight text-ink">Chalkline</span>
        </Link>
        <nav
          aria-label="Main"
          className="hidden min-w-0 flex-1 items-center justify-end gap-1 text-14 font-medium text-ink-soft sm:flex"
        >
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={linkClass}>
              {l.label}
              {l.href === '/dashboard' && <NewSharedBadge />}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:ml-0">
          <AccountButton />
          <PhoneMenu links={LINKS} />
        </div>
      </div>
    </header>
  );
}
