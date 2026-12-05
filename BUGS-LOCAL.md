# Chalkline bug list: local test

Tested on 4 December 2026 on this PC, against the dev servers already running from this folder:
the web app on http://localhost:3000 (`next dev --webpack`) and the sync server on
`ws://localhost:1234`.

The code tested is newer than the live site. It is commit `1867d53` ("Redesign the landing page
and board") plus the uncommitted work in progress: link previews (`shareMetadata.js`), the OG
image, the Apple icon and `icon.svg`. The live-site report is in [BUGS.md](BUGS.md); the numbers
below (#1 to #21) match it.

## Fix status (4 December 2026, not deployed yet)

| #   | Fix                                                                                                   |
| --- | ----------------------------------------------------------------------------------------------------- |
| N1  | The `next` link after sign-in must stay on this site (`/\example.com` now goes to /boards).           |
| N2  | Not fixable in code: create a separate dev Supabase project (README explains); cleanup script added.  |
| N3  | Owners can delete decks and quizzes; others remove them from the list. Card and question deletes ask. |
| N4  | Playwright opens every page once before the tests, and waits longer per check. Full suite passes.     |
| N5  | A new deck or quiz that fails to save shows the error and is not opened.                              |
| N6  | `npm run dev` stops the whole process tree on Windows, and both servers when one exits.               |
| N7  | App links on the landing page (a menu on phones); "Sign in" fits on phones.                           |
| N8  | The host screen says "Connecting to the live quiz server…" while Start is disabled.                   |
| N9  | The board toolbar fades at the edge where more tools are hidden.                                      |
| N10 | Link preview wave fixed; /favicon.ico points at the SVG icon.                                         |

## How it was tested

| Check                                                          | Result                                                                            |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Unit tests (`npm test`)                                        | 53 of 53 pass                                                                     |
| Lint (`npm run lint`)                                          | Clean                                                                             |
| Format (`npm run format:check`)                                | Clean apart from the bug-list files                                               |
| Existing e2e suite (`npx playwright test`)                     | First run: 6 pass, 2 fail, 2 skipped. Rerun of the 2 failures: both pass (see N4) |
| Extra e2e probes (guest users, Edge)                           | 17 probes; results below                                                          |
| Code review of the redesign commit and the uncommitted changes | New bugs N1 to N10                                                                |

**Local** means it was reproduced here. **Code** means it was found by reading the code.
`accounts.spec.js` was not run, because it creates real accounts.

## Bugs from the live report, checked locally

| #   | Bug                                                                                 | Locally                                                                                                                                                                 |
| --- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Anyone with a quiz link can open the builder and change questions and answers       | **Still there** (Local)                                                                                                                                                 |
| 2   | Anyone can fake the tutor or a student in a live quiz                               | **Still there** (Local): a script with the public key ended the quiz, and the student saw "99 / 2"                                                                      |
| 3   | Students see the answer key and can save any score                                  | Still there (Code)                                                                                                                                                      |
| 4   | A failed Supabase save or load crashes the sync server                              | Still there (Code)                                                                                                                                                      |
| 5   | Refreshing the tutor's page restarts the live quiz and loses all answers            | **Still there** (Local)                                                                                                                                                 |
| 6   | A student who drops out and comes back sees 0, and their result is not saved        | **Still there** (Local): student saw "0 / 2", tutor's list showed "1/2"                                                                                                 |
| 7   | A signed-in user can take over an unsaved board                                     | Still there (Code)                                                                                                                                                      |
| 8   | Local progress and streaks leak into the next account on the same browser           | Still there (Code)                                                                                                                                                      |
| 9   | Studying on two devices on the same day lowers the count                            | Still there (Code)                                                                                                                                                      |
| 10  | Pages wider than a phone screen                                                     | **Partly fixed by the redesign.** No page scrolls sideways now (390 px wide at 390 px). But see N7 and N9: "Sign in" and some board tools are still hidden off the edge |
| 11  | A bad board, deck or quiz link shows "Connecting…" or "Loading…" forever            | **Still there** (Local)                                                                                                                                                 |
| 12  | Homework can be resubmitted as often as the student likes                           | **Still there** (Local)                                                                                                                                                 |
| 13  | A failed homework save is not shown to the student                                  | Still there (Code)                                                                                                                                                      |
| 14  | After a refresh, "Send answer" comes back and the second answer is silently ignored | **Still there** (Local)                                                                                                                                                 |
| 15  | Making a board private does not kick out people already in it                       | Still there (Code)                                                                                                                                                      |
| 16  | Deleting a card mid-session ends the session                                        | **Now reproduced** (Local): the student page said "Nothing due right now" while the counter still said "3 left"                                                         |
| 17  | Renaming yourself reconnects the board and clears undo                              | Still there (Code)                                                                                                                                                      |
| 18  | Speed round can show fewer than 4 choices                                           | **Now reproduced** (Local): a 4-card deck where 3 cards share an answer showed only 2 buttons                                                                           |
| 19  | No limits on rooms or message size on the sync server                               | Still there (Code)                                                                                                                                                      |
| 20  | Sign-in token sent in the WebSocket URL                                             | Still there (Code)                                                                                                                                                      |
| 21  | Garbled characters in `e2e/quizzes.spec.js`; tests leave rooms in the database      | Still there. Worse locally, see N2                                                                                                                                      |

Checked and **not** a bug: pressing Delete in replay mode does not delete the selected mark.

## New bugs found locally

| #   | Severity | Area           | Bug                                                                                                                                            | Found by                           |
| --- | -------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| N1  | High     | Sign-in        | Open redirect after sign-in: `/login?next=/%5Cevil.com` sends a signed-in user to another site                                                 | Code, with the URL parsing checked |
| N2  | High     | Setup          | Local development uses the production Supabase project, so local tests and experiments write to the live database                              | Code                               |
| N3  | Medium   | Decks, quizzes | Decks and quizzes cannot be deleted or removed from your lists; deleting a card or question has no confirm and no undo                         | Code                               |
| N4  | Medium   | Tests          | Two e2e tests are flaky on the local dev server                                                                                                | Local                              |
| N5  | Medium   | Decks, quizzes | If saving a new deck or quiz to your account fails, it opens anyway and is silently not saved                                                  | Code                               |
| N6  | Low      | Setup          | `npm run dev` can leave the servers running after Ctrl+C on Windows                                                                            | Code (likely)                      |
| N7  | Low      | Navigation     | The landing page has no links to Boards, Flashcards, Quizzes or Progress at the top; on phones, "Sign in" is hidden off the edge of the header | Local                              |
| N8  | Low      | Live quiz      | The tutor's "Start quiz" button stays greyed out with no explanation while Realtime connects                                                   | Local                              |
| N9  | Low      | Board, mobile  | On phones the board toolbar scrolls sideways, but nothing shows that more tools are there                                                      | Local                              |
| N10 | Low      | Link previews  | OG image: the headline overlaps the decorative stroke and is not bold. `/favicon.ico` now returns 404                                          | Local                              |

---

### N1. Open redirect after sign-in (High, Code)

`safeNext` ([SignIn.js:8-10](apps/web/components/SignIn.js#L8-L10)) accepts any `next` that starts
with `/` and not `//`. Browsers treat a backslash or a tab after the first `/` the same as `//`:

| `next` value                                        | Where the browser goes |
| --------------------------------------------------- | ---------------------- |
| `/\example.com` (in a URL: `/%5Cexample.com`)       | `http://example.com/`  |
| `/<tab>/example.com` (in a URL: `/%09/example.com`) | `http://example.com/`  |

The login page ([LoginPage.js](apps/web/components/LoginPage.js)) and the auth callback
([AuthCallback.js](apps/web/components/AuthCallback.js)) call `router.replace(next)` as soon as the
person is signed in.

- **Example:** a link to `https://chalkline-three.vercel.app/login?next=/%5Cevil.example` looks
  like Chalkline, but sends a signed-in student to a fake "sign in again" page.
- **Not tested end to end** here, because it needs a signed-in account. The URL parsing was
  checked with Node's `URL`, which follows the same rules as browsers.
- **Fix idea:** resolve it with `new URL(next, location.origin)`, and allow it only if the
  `origin` is unchanged. Then use the resulting `pathname + search + hash`.

### N2. Local development uses the production Supabase project (High, Code)

`apps/sync/.env` and `apps/web/.env.local` point at the same Supabase project as the live site, and
the sync server runs with `--env-file-if-exists=.env`. As a result:

- every local e2e run and every board drawn while developing is saved in the live database.
  This test alone added about 25 throwaway rooms with ids starting `e2e`, `gm`, `hw`, `lv`, `pr`,
  `ld`, `lb`, `lg` and `mob`;
- running `accounts.spec.js` locally creates and deletes real users in production;
- a bad migration tried locally would hit live users.

**Fix idea:** create a second Supabase project for development and testing, or use
`supabase start` (local Docker), and keep the production keys only in Vercel and Railway.

### N3. Decks and quizzes cannot be deleted; card and question deletes have no confirm or undo (Medium, Code)

- Boards have Delete and Remove in [MyBoards.js](apps/web/components/MyBoards.js), but
  [DecksHome.js](apps/web/components/DecksHome.js) and
  [QuizzesHome.js](apps/web/components/quiz/QuizzesHome.js) have no delete or remove button.
  `useMyItems().forget` exists but nothing uses it. Old test decks and quizzes stay in your
  lists forever.
- Deleting a card ([DeckEditor.js:185](apps/web/components/DeckEditor.js#L185)) or a question
  ([QuizBuilder.js:379](apps/web/components/quiz/QuizBuilder.js#L379)) happens at once, for every
  editor, with no confirm and no undo. A mis-click loses the card.

### N4. Two e2e tests are flaky on the local dev server (Medium, Local)

On the first full run these two tests failed; on a rerun both passed:

- `games.spec.js` "all four games run from one deck": the games page showed 0 cards. The page
  reloaded itself partway through the test (`navigated to /d/gm…` in the log). This is the dev
  server compiling the route on first visit and doing a full reload.
- `quizzes.spec.js` live quiz: "Start quiz (5 questions)" was still disabled after Playwright's
  default 5-second wait, because Supabase Realtime had not connected yet.

My mobile probe also got `net::ERR_ABORTED` on `/dashboard` once, for the same reason.

**Fix idea:** warm up the routes before the suite (a `globalSetup` that visits each page once), and
give the live-quiz `toBeEnabled()` check a longer timeout, for example 20 seconds.

### N5. A new deck or quiz that fails to save is opened anyway (Medium, Code)

`newDeck` ([DecksHome.js](apps/web/components/DecksHome.js)) and the matching code in
[QuizzesHome.js](apps/web/components/quiz/QuizzesHome.js) do `await createRoom(...)`, ignore the
error and go to the new page anyway. If the insert fails, the deck works, but it is not on the
account. It disappears from the list on another device, and the owner never becomes the owner (see
#7).

### N6. `npm run dev` can leave the servers running after Ctrl+C on Windows (Low, Code, likely)

[scripts/dev.mjs](scripts/dev.mjs) starts each server with `shell: true` and stops them with
`child.kill('SIGINT')`. On Windows that stops `cmd.exe`, not the `node` processes under it, so
`next dev` and the sync server can keep running and keep ports 3000 and 1234. This is probably why
"port 3000 is taken by some other process" keeps happening: today port 3000 was held by a Chalkline
`next dev` (PID 14724).

**Fix idea:** spawn `npm` without a shell (`npm.cmd` on Windows), or stop the process tree with
`taskkill /pid <pid> /T /F`.

### N7. Landing page has no app links at the top; "Sign in" hidden on phones (Low, Local)

- [LandingNav.js](apps/web/components/landing/LandingNav.js) only links to `#features` and
  `#replay`. A returning user on the home page has no way to reach their boards, decks, quizzes or
  progress except the footer.
- On inner pages at 390 px wide, the header nav fits Boards, Flashcards, Quizzes and Progress, but
  "Sign in" sits past the edge in a sideways-scrolling area with no visible scrollbar.

### N8. "Start quiz" greyed out with no explanation (Low, Local)

While Supabase Realtime connects, which took more than 5 seconds locally, the tutor sees a disabled
"Start quiz (5 questions)" button and no message. Show "Connecting…" until `live.connected` is
true, and show an error if it never connects.

### N9. Mobile board toolbar hides the rest of its tools (Low, Local)

On phones, the bottom toolbar ([Toolbar.js:291](apps/web/components/Toolbar.js#L291)) uses
`overflow-x-auto` with the scrollbar hidden. At 390 px only Pan, Pen, Eraser, Laser, Shapes and
Text show. Sticky notes, mind maps, templates, colours and undo are off-screen, with no fade or
arrow to say so. The Next.js dev badge also covers the first button, but that only happens in dev.

### N10. Link preview image and favicon (Low, Local)

- The OG image ([opengraph-image.js](apps/web/app/opengraph-image.js)) renders, but the headline
  "Teach live. Replay every stroke." runs over the light wave, and `fontWeight: 700` comes out at
  normal weight, because no bold font is passed to `ImageResponse`.
- `app/favicon.ico` was deleted (staged). Pages now point to `icon.svg`, but browsers and crawlers
  still request `/favicon.ico` directly and get a 404.

## Working as expected locally

These passed: the shared board with cursors, undo/redo, eraser, select, move and replay; the
keyboard mind map and flowchart template; deck editing and study, including Again and Easy; all four
games (on rerun); streaks, goal and journal (guest); homework marking; and the 5-question live quiz
with two students (on rerun). The new landing page, board skeleton, empty-board hint, help button,
OG image, `icon.svg` and Apple icon all load. Link previews have the right title and an absolute
image URL.
