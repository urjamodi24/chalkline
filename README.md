# Chalkline

A shared whiteboard for live lessons. Open a board, send the link, and draw together with live
cursors. Every stroke is saved with its time, so a student can replay the lesson later and watch it
build up again.

![Two people drawing on one board](docs/board.png)

**Live demo:** _coming soon (Vercel)_

## What works today (phase 1)

- **Whiteboard:** pen (pressure-aware, smoothed with perfect-freehand), rectangle, ellipse,
  diamond, line, arrow, text, sticky notes, eraser, eight colours, four widths.
- **Infinite canvas:** scroll in any direction (Shift + wheel for sideways), drag with the hand
  tool, the middle mouse button or Space, and zoom with Ctrl + scroll or the zoom buttons.
- **Select and edit:** click a mark to move it and change its width, colour, opacity and layer
  order in the side panel. Double-click text or a sticky note to edit it.
- **Mind maps:** press M (or use the node tool), type, then Tab adds a child and Enter adds a
  sibling. The map lays itself out, and dragging the centre node moves the whole map.
- **Flowcharts:** arrows and lines drawn from one shape to another stay attached when the shapes
  move. Double-click a rectangle, ellipse or diamond to label it.
- **Templates:** mind map, flowchart, and pros and cons, each added as one undoable step.
- **Flashcards:** decks at `/d/<deck id>` share by link and sync live like boards. The study
  screen flips each card and grades it Again, Hard, Good or Easy, scheduled with SM-2
  ([`sm2.js`](packages/shared/src/sm2.js)). Again brings a card back in the same session. Study
  progress is kept in the browser until sign-in arrives.
- **Accounts (Supabase):** sign in with an email link (or Google once enabled). Boards and decks
  you make are saved to **My boards** and **My decks**; a board can be made private, and the sync
  server then refuses anyone who is not the owner or a member. Study progress follows your account.
  Guests can still join open links without signing up.
- **Laser pointer** that everyone in the room sees, fading as it goes.
- **Undo and redo** of your own strokes only (Ctrl+Z, Ctrl+Shift+Z or Ctrl+Y).
- **Share link:** "New board" makes a random room id; anyone with `/b/<room id>` joins the same
  board. Guests pick a name; no sign-up.
- **Live cursors** with each person's name and colour, and other people's strokes appear while they
  are still drawing them.
- **Stroke-by-stroke replay:** play, pause, 1x/2x/4x and a scrubber that shows the board as it was
  at any moment. Long pauses are shortened so replays don't sit still.
- **Boards survive a refresh** and a server restart.

![Replay halfway through a lesson](docs/replay.png)

Keyboard: `V` select, `H` pan, `P` pen, `E` eraser, `K` laser, `R` rectangle, `O` ellipse,
`D` diamond, `A` arrow, `L` line, `T` text, `S` sticky note, `N` mind map node, `M` new mind map, `Delete` removes the selection,
`Ctrl+0` resets the view.

## How it works

```
 Browser A ──┐                          ┌── Browser B
  canvas     │  y-websocket protocol    │    canvas
  Yjs doc  ◄─┼──── WebSocket ─────► Node.js sync server ◄──── WebSocket ────┼─► Yjs doc
             │   (strokes + cursors)    │  one Yjs doc per room, saved to disk
```

- **One event list.** A board is a Yjs document with one shared array, `events`. Every drawing
  action appends one event: `{ id, author, tool, points, color, width, ts, duration }`. The eraser
  appends an event listing the ids it hides, and moving or restyling appends an `update` event.
  Nothing is edited in place. The schema lives in
  [`packages/shared/src/events.js`](packages/shared/src/events.js) and is checked with Zod.
- **Live board = replay at the end of time.** `boardAt(events, t)` folds the events up to time `t`
  into the visible marks. The live board calls it with no `t`; replay calls it with the scrubber
  position. A pen stroke caught mid-draw is cut to the points drawn so far, so replay animates
  each stroke. See [`replay.js`](packages/shared/src/replay.js).
- **Sync** uses Yjs CRDTs, so two people drawing at once never conflict. The server
  ([`apps/sync/src/server.js`](apps/sync/src/server.js)) speaks the standard y-websocket protocol,
  relays document updates and presence (cursors, in-progress strokes), and saves each room.
- **Undo** uses the Yjs `UndoManager`, tracking only changes this browser made, so you can't undo
  someone else's work.

## Repo layout

| Folder            | What lives there                                                  |
| ----------------- | ----------------------------------------------------------------- |
| `apps/web`        | Next.js app (App Router, React, Tailwind): board, toolbar, replay |
| `apps/sync`       | Node.js WebSocket server for Yjs rooms                            |
| `packages/shared` | Stroke events, replay and hit testing, with unit tests            |
| `e2e`             | Playwright test with two browsers in one room                     |

## Run it locally

Needs Node.js 22 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000 and click **New board**. Open the same link in a second window (or
another device on your network) to draw together.

| Command            | What it does                              |
| ------------------ | ----------------------------------------- |
| `npm run dev`      | Sync server on :1234 and web app on :3000 |
| `npm test`         | Unit tests (Node's built-in test runner)  |
| `npm run test:e2e` | Two-browser Playwright test               |
| `npm run lint`     | ESLint                                    |
| `npm run format`   | Prettier                                  |
| `npm run build`    | Production build of the web app           |

Supabase is optional: copy your project URL and publishable key into `apps/web/.env.local`, and
the URL and secret key into `apps/sync/.env` (both ignored by git), then run
[`supabase/migrations/0001_rooms_and_progress.sql`](supabase/migrations/0001_rooms_and_progress.sql)
in the Supabase SQL editor. Without it, everything runs as guests and boards are saved to disk.

The web app finds the sync server through `NEXT_PUBLIC_SYNC_URL` (see `apps/web/.env.example`);
it defaults to `ws://localhost:1234`.

**Windows note:** Windows Smart App Control can block the native compilers that Next.js and some
test tools ship. The project works around it: `npm install` adds the WebAssembly build of the Next.js
compiler on Windows, the web app runs with webpack, unit tests use Node's built-in runner, and
Playwright uses the installed Edge. CI and Vercel run on Linux and are unaffected.

## Roadmap

Phase 2 adds Supabase sign-in and saved boards, mind maps, flashcards with spaced repetition, an AI
flashcard generator traced in Langfuse, quizzes and games, a study journal, and an Expo mobile app.
