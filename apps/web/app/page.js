import Link from 'next/link';
import {
  BarChart3,
  Check,
  Globe,
  Link2,
  PenLine,
  PlayCircle,
  Rewind,
  Sparkles,
  UserRoundX,
} from 'lucide-react';
import LandingNav from '@/components/landing/LandingNav';
import BoardMockup from '@/components/landing/BoardMockup';
import ReplayShowcase from '@/components/landing/ReplayShowcase';
import Reveal from '@/components/landing/Reveal';
import NewBoardButton from '@/components/NewBoardButton';
import { LogoMark } from '@/components/TopBar';
import HelpButton from '@/components/HelpButton';

/*
 * Feature clusters. `soon: true` marks planned features that are not built yet,
 * so the page never promises something the app can't do today.
 */
const CLUSTERS = [
  {
    id: 'draw',
    title: 'Draw & collaborate',
    body: 'A fast, infinite board for two or twenty. Everyone sees each other’s cursor and strokes as they happen.',
    Icon: PenLine,
    tint: 'bg-sky',
    ink: 'text-sky-ink',
    pills: [
      { label: 'Pen & shapes' },
      { label: 'Text & eraser' },
      { label: 'Undo / redo' },
      { label: 'Live cursors' },
      { label: 'Math tools', soon: true },
    ],
  },
  {
    id: 'replay',
    title: 'Replay & revise',
    body: 'Every stroke is saved with its time. Scrub back through a lesson to see exactly how an idea was built.',
    Icon: Rewind,
    tint: 'bg-peach',
    ink: 'text-peach-ink',
    pills: [
      { label: 'Stroke-by-stroke replay' },
      { label: 'Timeline scrubber' },
      { label: '1x · 2x · 4x speed' },
      { label: 'Saved boards' },
    ],
  },
  {
    id: 'learn',
    title: 'Learn & practise',
    body: 'Turn a lesson into practice. Cards you get wrong come back sooner, and games keep it fun.',
    Icon: Sparkles,
    tint: 'bg-lavender',
    ink: 'text-lavender-ink',
    pills: [
      { label: 'Spaced-repetition flashcards' },
      { label: 'Live & homework quizzes' },
      { label: 'Match · fill the gap · spelling · speed' },
      { label: 'Vocab & conjugation tables', soon: true },
    ],
  },
  {
    id: 'plan',
    title: 'Plan & track',
    body: 'Map out ideas, then watch progress grow with goals, streaks and a journal that tutors can see.',
    Icon: BarChart3,
    tint: 'bg-mint',
    ink: 'text-mint-ink',
    pills: [
      { label: 'Mind maps & flowcharts' },
      { label: 'Sticky notes' },
      { label: 'Journal, goals & streaks' },
      { label: 'Progress dashboard' },
      { label: 'Charts & PDF export', soon: true },
    ],
  },
];

const STEPS = [
  {
    n: 1,
    title: 'Open a board',
    body: 'One click, no account. You get a fresh board with its own link.',
    Icon: PenLine,
  },
  {
    n: 2,
    title: 'Share the link',
    body: 'Send it to a student, tutor or study buddy. They pick a name and join.',
    Icon: Link2,
  },
  {
    n: 3,
    title: 'Replay & practise',
    body: 'Watch the lesson again stroke by stroke, then drill it with flashcards and games.',
    Icon: PlayCircle,
  },
];

const TRUST = [
  { Icon: Check, label: 'Free forever for solo learners' },
  { Icon: UserRoundX, label: 'No sign-up to try' },
  { Icon: Globe, label: 'Works in the browser' },
];

const FOOTER = [
  {
    title: 'Product',
    links: [
      { href: '/boards', label: 'Boards' },
      { href: '/decks', label: 'Flashcards' },
      { href: '/quizzes', label: 'Quizzes' },
      { href: '/dashboard', label: 'Progress' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { href: '#how', label: 'How it works' },
      { href: '#replay', label: 'Replay demo' },
      { href: 'https://github.com/urjamodi24/chalkline', label: 'Source on GitHub' },
    ],
  },
  {
    title: 'Legal',
    links: [{ label: 'Privacy (coming soon)' }, { label: 'Terms (coming soon)' }],
  },
];

function Eyebrow({ children }) {
  return (
    <p className="text-12 font-semibold uppercase tracking-[0.12em] text-primary">{children}</p>
  );
}

export default function Home() {
  return (
    <div className="min-h-dvh overflow-x-clip">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-ink focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>
      <LandingNav />

      <main id="main">
        {/* ── Hero ── */}
        <section className="relative">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[560px] bg-[radial-gradient(60%_60%_at_80%_10%,var(--color-lavender)_0%,transparent_70%),radial-gradient(50%_50%_at_10%_30%,var(--color-peach)_0%,transparent_70%)] opacity-70"
            aria-hidden="true"
          />
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-12 sm:px-6 md:pt-20 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:pb-24">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-2 rounded-pill border border-line bg-paper/80 px-3 py-1 text-12 font-medium text-ink-soft shadow-xs">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Free whiteboard for tutors and self-learners
              </span>
              <h1 className="mt-6 font-display text-[34px] font-semibold min-[400px]:text-[40px] leading-[1.08] tracking-tight text-ink [font-variation-settings:'SOFT'_100] sm:text-48 md:text-64">
                Teach on a shared whiteboard.{' '}
                <span className="relative whitespace-nowrap text-primary">
                  Replay every stroke
                  <svg
                    viewBox="0 0 300 12"
                    className="absolute -bottom-2 left-0 h-3 w-full"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M2 9 C 80 2, 200 2, 298 7"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      opacity="0.45"
                    />
                  </svg>
                </span>{' '}
                later.
              </h1>
              <p className="mt-6 max-w-xl text-16 text-ink-soft sm:text-20 sm:leading-8">
                Study on your own board, or send a link and draw with your tutor or team in real
                time. Every lesson is saved stroke by stroke, so you can watch it build up again and
                turn it into practice.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <NewBoardButton label="Open a board" />
                <a
                  href="#replay"
                  className="inline-flex h-12 items-center gap-2 rounded-control border border-line bg-paper px-6 text-16 font-semibold text-ink shadow-xs transition hover:-translate-y-px hover:border-stone-300 hover:shadow-card"
                >
                  <PlayCircle size={18} aria-hidden="true" /> See a demo replay
                </a>
              </div>
              <p className="mt-4 text-14 text-ink-muted">No sign-up needed. Works on any device.</p>
            </div>
            <Reveal>
              <BoardMockup />
            </Reveal>
          </div>
        </section>

        {/* ── Features ── */}
        <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
          <Reveal className="max-w-2xl">
            <Eyebrow>Everything for a lesson</Eyebrow>
            <h2 className="mt-3 text-32 font-semibold tracking-tight text-ink">
              One board to teach, revise and practise.
            </h2>
            <p className="mt-4 text-16 text-ink-soft">
              Grouped the way you actually use them, from the first stroke to the last review.
            </p>
          </Reveal>
          <div className="mt-12 grid gap-6 sm:grid-cols-2">
            {CLUSTERS.map((c, i) => (
              <Reveal
                key={c.id}
                delay={i * 80}
                as="article"
                className={`group rounded-card border border-line/60 ${c.tint} p-6 shadow-card transition duration-300 ease-out-soft hover:-translate-y-1 hover:shadow-lift sm:p-8`}
              >
                <span
                  className={`grid h-12 w-12 place-items-center rounded-control bg-paper/80 ${c.ink} shadow-xs`}
                >
                  <c.Icon size={22} aria-hidden="true" />
                </span>
                <h3 className="mt-6 text-20 font-semibold text-ink">{c.title}</h3>
                <p className="mt-2 text-14 leading-6 text-ink-soft">{c.body}</p>
                <ul className="mt-6 flex flex-wrap gap-2">
                  {c.pills.map((p) => (
                    <li
                      key={p.label}
                      className={`rounded-pill px-3 py-1 text-12 font-medium ${
                        p.soon
                          ? 'border border-dashed border-ink/20 text-ink-soft'
                          : 'bg-paper/80 text-ink shadow-xs'
                      }`}
                    >
                      {p.label}
                      {p.soon && <span className="ml-1 text-ink-muted">· soon</span>}
                    </li>
                  ))}
                </ul>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ── How it works ── */}
        <section id="how" className="border-y border-line bg-paper">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
            <Reveal className="max-w-2xl">
              <Eyebrow>How it works</Eyebrow>
              <h2 className="mt-3 text-32 font-semibold tracking-tight text-ink">
                From blank board to revision in three steps.
              </h2>
            </Reveal>
            <ol className="relative mt-12 grid gap-8 md:grid-cols-3">
              <span
                className="absolute left-6 right-6 top-6 hidden h-px border-t border-dashed border-stone-300 md:block"
                aria-hidden="true"
              />
              {STEPS.map((s, i) => (
                <Reveal as="li" key={s.n} delay={i * 100} className="relative">
                  <span className="relative grid h-12 w-12 place-items-center rounded-full border border-line bg-cream text-16 font-semibold text-ink shadow-xs">
                    {s.n}
                  </span>
                  <h3 className="mt-6 flex items-center gap-2 text-20 font-semibold text-ink">
                    <s.Icon size={20} className="text-primary" aria-hidden="true" /> {s.title}
                  </h3>
                  <p className="mt-2 max-w-xs text-14 leading-6 text-ink-soft">{s.body}</p>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Replay showcase ── */}
        <section id="replay" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-32">
          <div className="grid items-center gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <Reveal>
              <Eyebrow>Lesson replay</Eyebrow>
              <h2 className="mt-3 font-display text-32 font-semibold tracking-tight text-ink [font-variation-settings:'SOFT'_100] sm:text-48">
                Missed a step? Rewind the board.
              </h2>
              <p className="mt-6 text-16 leading-7 text-ink-soft">
                A photo of a whiteboard shows the answer. A Chalkline replay shows how you got
                there. Every stroke is stored with its time and who drew it, so you can play the
                lesson back, speed it up, or drag to the exact moment it clicked.
              </p>
              <ul className="mt-6 space-y-3 text-14 text-ink">
                {[
                  'Play, pause and scrub any lesson',
                  'Long pauses are shortened automatically',
                  'Drag around the board while it plays',
                ].map((t) => (
                  <li key={t} className="flex items-start gap-3">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary-tint text-primary">
                      <Check size={12} strokeWidth={3} aria-hidden="true" />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-14 text-ink-muted">
                Try it: press play or drag the slider below the board.
              </p>
            </Reveal>
            <Reveal delay={100}>
              <ReplayShowcase />
            </Reveal>
          </div>
        </section>

        {/* ── Trust strip ── */}
        <section className="px-4 sm:px-6">
          <Reveal className="mx-auto max-w-6xl rounded-card border border-line bg-paper px-6 py-6 shadow-card">
            <ul className="flex flex-col items-center justify-center gap-4 text-14 font-medium text-ink sm:flex-row sm:gap-8">
              {TRUST.map(({ Icon, label }, i) => (
                <li key={label} className="flex items-center gap-2">
                  {i > 0 && (
                    <span
                      className="mr-6 hidden h-1 w-1 rounded-full bg-stone-300 sm:block"
                      aria-hidden="true"
                    />
                  )}
                  <Icon size={16} className="text-mint-ink" aria-hidden="true" />
                  {label}
                </li>
              ))}
            </ul>
          </Reveal>
        </section>

        {/* ── Final CTA ── */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
          <Reveal className="relative overflow-hidden rounded-[24px] border border-primary/15 bg-primary-tint px-6 py-16 text-center shadow-card sm:px-12">
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.12] [background-image:radial-gradient(var(--color-primary)_1px,transparent_1px)] [background-size:16px_16px]"
              aria-hidden="true"
            />
            <h2 className="relative font-display text-32 font-semibold tracking-tight text-ink [font-variation-settings:'SOFT'_100] sm:text-48">
              Your next lesson starts on a blank board.
            </h2>
            <p className="relative mx-auto mt-4 max-w-lg text-16 text-ink-soft">
              Open one now and share the link. You can make an account later to keep your boards.
            </p>
            <div className="relative mt-8 flex justify-center">
              <NewBoardButton label="Open a board" testId="cta-new-board" />
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-line bg-paper">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_repeat(3,1fr)]">
          <div>
            <Link href="/" className="flex items-center gap-2" aria-label="Chalkline home">
              <LogoMark />
              <span className="text-16 font-semibold tracking-tight text-ink">Chalkline</span>
            </Link>
            <p className="mt-4 max-w-xs text-14 text-ink-muted">
              A free whiteboard for learning and planning, with stroke-by-stroke replay.
            </p>
          </div>
          {FOOTER.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h3 className="text-12 font-semibold uppercase tracking-[0.12em] text-ink-muted">
                {col.title}
              </h3>
              <ul className="mt-4 space-y-2 text-14">
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.href ? (
                      <a
                        href={l.href}
                        className="text-ink-soft transition-colors hover:text-primary"
                      >
                        {l.label}
                      </a>
                    ) : (
                      <span className="text-ink-muted">{l.label}</span>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="border-t border-line">
          <p className="mx-auto max-w-6xl px-4 py-6 text-12 text-ink-muted sm:px-6">
            © Chalkline. Made for learners everywhere.
          </p>
        </div>
      </footer>

      <HelpButton />
    </div>
  );
}
