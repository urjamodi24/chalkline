import Link from 'next/link';
import { LogoMark } from '../TopBar';
import AccountButton from '../AccountButton';
import NewBoardButton from '../NewBoardButton';

const LINKS = [
  { href: '#features', label: 'Features' },
  { href: '#replay', label: 'Replay' },
];

/** Sticky top bar for the landing page, with a blurred backdrop. */
export default function LandingNav() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-cream/80 backdrop-blur-md supports-[backdrop-filter]:bg-cream/70">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2" aria-label="Chalkline home">
          <LogoMark />
          <span className="text-16 font-semibold tracking-tight text-ink">Chalkline</span>
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="rounded-control px-3 py-2 text-14 font-medium text-ink-soft transition-colors hover:bg-stone-100 hover:text-ink"
            >
              {l.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <AccountButton />
          <NewBoardButton label="Start a board" size="sm" testId="nav-new-board" />
        </div>
      </div>
    </header>
  );
}
