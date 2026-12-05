# Chalkline

A free learning app for any subject. Teach live on a shared whiteboard, replay every lesson stroke
by stroke, then turn it into flashcards and study them with spaced repetition.

![Two people on one board, with the properties panel open](docs/board.png)

**Live demo:** [chalkline-three.vercel.app](https://chalkline-three.vercel.app/)

## Features

### Live whiteboard

- **Share a link, draw together.** "New board" makes a room; anyone with `/b/<room id>` joins it.
  Guests just pick a name. Everyone sees each other's named cursors and strokes, even while they are
  still being drawn.
- **Tools:** pressure-aware pen (perfect-freehand), rectangle, ellipse, diamond, line, arrow, text,
  sticky notes, eraser, laser pointer, eight colours and four widths.
- **Infinite canvas:** scroll in any direction (Shift + wheel for sideways), drag with the hand tool,
  the middle mouse button or Space, and zoom with Ctrl + scroll.
- **Select and edit:** move any mark and change its width, colour, opacity and layer order.
- **Undo and redo** of your own changes only, so you never undo someone else's work.

### Stroke-by-stroke replay

Every change is a timestamped event, so the whole lesson can be played back with play, pause,
1x/2x/4x and a scrubber that shows the board as it was at any moment. Long pauses are shortened.

![Replay halfway through a lesson](docs/replay.png)

### Mind maps and flowcharts

- **Mind maps you build with the keyboard:** press M, type, then Tab adds a child and Enter adds a
  sibling. The map lays itself out, and dragging the centre node moves the whole map.
- **Attached arrows:** an arrow drawn from one shape to another stays attached when either moves.
  Double-click a shape to label it.
- **Templates:** mind map, flowchart, and pros and cons, each added as one undoable step.

| Mind map                                     | Flowchart                                               |
| -------------------------------------------- | ------------------------------------------------------- |
| ![A mind map about German](docs/mindmap.png) | ![A flowchart with attached arrows](docs/flowchart.png) |

### Flashcards with spaced repetition

Decks share by link and sync live like boards. The study screen flips each card and grades it
Again, Hard, Good or Easy, scheduled with the SM-2 algorithm
([`sm2.js`](packages/shared/src/sm2.js)). Again brings a card back in the same session.

| Deck editor                              | Study screen                       |
| ---------------------------------------- | ---------------------------------- |
| ![A deck of German nouns](docs/deck.png) | ![Studying a card](docs/study.png) |

### Quizzes and games

- **Quiz builder:** multiple choice, true or false, fill the gap and match pairs, auto-graded with
  options to ignore capital letters and accents ([`quiz.js`](packages/shared/src/quiz.js)).
- **Live quizzes:** the tutor shows one question at a time and sees each student's answer arrive.
  The sync server runs the quiz ([`live.js`](apps/sync/src/live.js)): it keeps the state, so a
  refresh on either side picks up where it was, and it does the marking.
- **Homework:** send a link with a due date. Students get the questions without the answers; the
  sync server marks what they hand in, saves one attempt per signed-in student, and the tutor sees
  each score. Late work is marked.
- **Only the person who made a quiz can edit or run it.** The first browser to open a room gets a
  secret room key; the sync server keeps its hash and checks it.
- **Four games from any deck:** match the pairs, fill the gap, spelling scramble, and a 60-second
  speed round.

### Streaks, goals and journal

- **Daily goal** in cards or minutes, a **streak** counted in your own time zone (studying at 23:50
  and 00:10 counts as two days), and a chart of the last seven days
  ([`streaks.js`](packages/shared/src/streaks.js)).
- **Study journal** after each session: what you learned, what was hard, what's next and how
  confident you feel. Entries are private; share one and only the deck's owner (your tutor) can read
  it, which row level security enforces.

### Accounts and privacy

Sign in with an email link (Supabase Auth). Your boards and decks are listed under **My boards**
and **My decks**, and study progress follows you to every device. A board can be made private:
Postgres row level security hides it, and the sync server refuses any connection that is not the
owner or a member. An open link can also be set to view only. Guests can still join open links
without an account.

Keyboard on the board: `V` select, `H` pan, `P` pen, `E` eraser, `K` laser, `R` rectangle,
`O` ellipse, `D` diamond, `A` arrow, `L` line, `T` text, `S` sticky note, `N` mind map node,
`M` new mind map, `Delete` removes the selection, `Ctrl+0` resets the view.

## How it works

```
 Browser A ─┐                                   ┌─ Browser B
 Yjs doc    │◄──── WebSocket (y-websocket) ────►│  Yjs doc
            └──────────► Node.js sync server ◄──┘
                         one Yjs doc per room
                         checks Supabase tokens for private rooms
                         saves rooms to Postgres (room_states)

 Browser ──► Supabase (Auth, Postgres with row level security): accounts, room lists, progress
```

- **One event list.** A board is a Yjs document with one shared array of events. Drawing appends
  an event; erasing appends an event listing the ids it hides; moving or restyling appends an
  `update` event. Nothing is edited in place. Events are checked with Zod
  ([`events.js`](packages/shared/src/events.js)).
- **The live board is replay at the end of time.** `boardAt(events, t)` folds the events up to time
  `t` into the visible marks, then lays out mind maps and attaches arrows. The live board calls it
  with no `t`; replay calls it with the scrubber position
  ([`replay.js`](packages/shared/src/replay.js), [`diagram.js`](packages/shared/src/diagram.js)).
- **Sync** uses Yjs CRDTs, so two people drawing at once never conflict. The server
  ([`server.js`](apps/sync/src/server.js)) relays updates and presence, and saves each room.
- **Privacy is enforced twice:** row level security in Postgres decides what each signed-in person
  can read ([`supabase/migrations`](supabase/migrations)), and the sync server checks the person's
  Supabase token before it lets them into a private room.

## Tech stack

JavaScript (with JSDoc and Zod), Next.js 16 App Router, React 19, Tailwind CSS 4, Yjs, Node.js
(`ws`), Supabase (Auth, Postgres, row level security), Playwright, Node's built-in test runner,
ESLint, Prettier and GitHub Actions, in an npm workspaces monorepo.

| Folder            | What lives there                                                 |
| ----------------- | ---------------------------------------------------------------- |
| `apps/web`        | Next.js app: board, replay, decks, study, sign-in                |
| `apps/sync`       | Node.js WebSocket server for Yjs rooms                           |
| `packages/shared` | Events, replay, diagrams, hit testing and SM-2, with unit tests  |
| `supabase`        | SQL migrations: tables and row level security policies           |
| `e2e`             | Playwright tests, including two- and three-browser live sessions |

## Run it locally

Needs Node.js 22 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000 and click **New board**. Open the same link in a second window (or
another device on your network) to draw together.

| Command                      | What it does                              |
| ---------------------------- | ----------------------------------------- |
| `npm run dev`                | Sync server on :1234 and web app on :3000 |
| `npm test`                   | Unit tests                                |
| `npm run test:e2e`           | Playwright end-to-end tests               |
| `npm run cleanup:test-rooms` | Lists rooms left by the tests             |
| `npm run lint`               | ESLint                                    |
| `npm run format`             | Prettier                                  |
| `npm run build`              | Production build of the web app           |

**Supabase is optional.** Without it, everything runs as guests and rooms are saved to disk. To
turn on accounts, put your project URL and publishable key in `apps/web/.env.local`, the URL and
secret key in `apps/sync/.env` (both are ignored by git; see `apps/web/.env.example`), and run the
files in [`supabase/migrations`](supabase/migrations) in order in the Supabase SQL editor.

**Use a separate Supabase project for development and tests.** The end-to-end tests create
boards, decks and quizzes, and `E2E_SUPABASE=1 npm run test:e2e` also creates (and deletes) test
accounts. Point `apps/web/.env.local` and `apps/sync/.env` at a dev project, not the one the live
site uses. `npm run cleanup:test-rooms` lists the rooms the tests left behind; add `-- --delete`
to remove them.

**Windows note:** Windows Smart App Control can block the native compilers that Next.js ships. The
project works around it: `npm install` adds the WebAssembly build of the Next.js compiler on
Windows, the web app runs with webpack, and Playwright uses the installed Edge. CI and Vercel run
on Linux and are unaffected.

## Roadmap

Next: an AI flashcard generator traced in Langfuse, and an Expo mobile app.
