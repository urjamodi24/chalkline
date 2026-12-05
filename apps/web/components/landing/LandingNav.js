import Link from 'next/link';
import { Menu } from 'lucide-react';
import { LogoMark } from '../TopBar';
import AccountButton from '../AccountButton';
import NewBoardButton from '../NewBoardButton';

const SECTIONS = [
  { href: '#features', label: 'Features' },
  { href: '#replay', label: 'Replay' },
];

/** The app itself, so returning users can get to their things from the home page. */
const APP = [
  { href: '/boards', label: 'Boards' },
  { href: '/decks', label: 'Flashcards' },
  { href: '/quizzes', label: 'Quizzes' },
  { href: '/templates', label: 'Templates' },
  { href: '/dashboard', label: 'Progress' },
];

const linkClass =
  'rounded-control px-3 py-2 text-14 font-medium text-ink-soft transition-colors hover:bg-stone-100 hover:text-ink';

/** Sticky top bar for the landing page, with a blurred backdrop. */
export default function LandingNav() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-cream/80 backdrop-blur-md supports-[backdrop-filter]:bg-cream/70">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2" aria-label="Chalkline home">
          <LogoMark />
          {/* The logo alone on the narrowest phones, so the buttons fit on one line. */}
          <span className="hidden text-16 font-semibold tracking-tight text-ink min-[400px]:inline">
            Chalkline
          </span>
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {SECTIONS.map((l) => (
            <a key={l.href} href={l.href} className={linkClass}>
              {l.label}
            </a>
          ))}
          <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
          {APP.map((l) => (
            <Link key={l.href} href={l.href} className={linkClass}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 whitespace-nowrap">
          <AccountButton />
          <NewBoardButton label="Start a board" size="sm" testId="nav-new-board" />
          {/* Small screens: the app's sections in a menu. */}
          <details className="relative lg:hidden">
            <summary
              className="grid h-10 w-10 cursor-pointer list-none place-items-center rounded-control text-ink-soft hover:bg-stone-100 [&::-webkit-details-marker]:hidden"
              aria-label="Menu"
              data-testid="landing-menu"
            >
              <Menu size={20} />
            </summary>
            <div className="absolute right-0 top-full mt-2 grid w-48 gap-0.5 rounded-card border border-line bg-paper p-2 shadow-float">
              {APP.map((l) => (
                <Link key={l.href} href={l.href} className={linkClass}>
                  {l.label}
                </Link>
              ))}
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
