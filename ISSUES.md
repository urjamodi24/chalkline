# Chalkline: open issues (7 December 2026)

Feedback from 7 December 2026, checked against the code at commit `ed5a885` and the live site,
https://chalkline-three.vercel.app. The mobile findings come from the new e2e spec
[`e2e/mobile.spec.js`](e2e/mobile.spec.js), run against the live site.

## Summary

| #   | Area       | Issue                                                               | Kind       | Priority |
| --- | ---------- | ------------------------------------------------------------------- | ---------- | -------- |
| 1   | Sign-in    | Remove "Continue with Google"                                       | Change     | High     |
| 2   | Account    | Let people pick a profile picture or avatar                         | Feature    | Medium   |
| 3   | Mobile     | Several pages are too wide or hide buttons on phones (8 problems)   | Bug        | High     |
| 4   | Boards     | Boards seem not to be saved: guests' boards never show in My boards | Bug        | High     |
| 5   | Flashcards | Turn a document of questions and answers into flashcards            | Feature    | Medium   |
| 6   | Journal    | Unclear how a student shares their journal with a tutor             | Bug and UX | High     |
| 7   | Quizzes    | Tutors cannot see students' answers, only the score                 | Feature    | High     |
| 8   | Onboarding | No tour the first time someone uses Chalkline                       | Feature    | Medium   |
| 9   | Lists      | No pagination: long lists are cut off or load everything at once    | Bug        | Medium   |

---

## 1. Remove sign-in with Google

**Now:** the sign-in page shows "Continue with Google" above the email form
([SignIn.js:113-119](apps/web/components/SignIn.js#L113-L119)). Google sign-in is not switched
on in Supabase, so pressing it shows "Google sign-in is not switched on yet".

**To do:**

- Delete the Google button, the "or" divider, `GoogleMark` and the `google()` handler in
  [SignIn.js](apps/web/components/SignIn.js).
- Change the comment "Email magic link or Google" and the one in
  [AuthCallback.js:10](apps/web/components/AuthCallback.js#L10).
- No other page, the README or the email templates mention Google sign-in (checked).
- Leave the Google provider off in Supabase (Authentication, Providers).

**Done when:** `/login` shows only the email form, and no page mentions Google sign-in.

**Status (7 December 2026, local, not deployed):** fixed. The button, its icon and handler are
gone; `e2e/regressions.spec.js` checks `/login` has no mention of Google.

## 2. Profile picture or avatar

**Now:** the account button is a coloured circle with the first letter of the name
([AccountButton.js:56-66](apps/web/components/AccountButton.js#L56-L66)). The same letter
circle is used for people on a board ([TopBar.js:25](apps/web/components/TopBar.js#L25)).
`profiles` has `display_name` and `color`, but no picture.

**To do:**

- Add `avatar_url text` to `profiles` (new migration `0006`).
- In the account menu, let people either upload a photo (the `media` bucket from migration
  `0005` already exists; keep it small, for example 256 × 256, under 200 KB) or pick one of a
  set of built-in avatars (simple illustrated faces or animals, kept in `public/avatars/`).
- Show the picture in the account button, in the board's "who's here" row and on cursors,
  falling back to the letter circle.
- Guests: allow a built-in avatar, kept in the browser with their name.

**Done when:** a signed-in person sets a picture once and sees it in the header and on every
board they join, on any device.

**Status (8 December 2026, local, not deployed):** done, except checking with a real account.

- **Needs migration
  [`0007_profile_avatars.sql`](supabase/migrations/0007_profile_avatars.sql)** (`0006` was
  already taken by guest quiz results). Until it is run, choosing a picture while signed in
  shows "Your picture could not be saved".
- 12 drawn avatars (fox, cat, bear, panda, owl, frog, rabbit, penguin, lion, koala, robot,
  star) are inline SVG in [Avatar.js](apps/web/components/Avatar.js), not files in
  `public/avatars/`. They are stored as `builtin:<id>`.
- Signed in: the account menu has a picture picker and "Upload a photo". Photos are cut to the
  middle square, 256 × 256, WebP, under 200 KB, and saved as `media/<user id>/avatar-….webp`;
  the old photo is deleted when it is replaced.
- Guests pick a drawn avatar in the name prompt, and change name or picture by clicking their
  own face in the board's top bar. A guest's avatar moves to the account at first sign-in if
  the account has none.
- Shown in the account button, the board's "who's here" row and on cursors. Avatars from other
  people come through board presence, so only drawn avatars and photos from this project's
  `media` bucket are shown; anything else falls back to the letter
  ([avatars.js](apps/web/lib/avatars.js)).
- Tests: `apps/web/lib/avatars.test.js`, `e2e/avatars.spec.js`. Photo upload needs a real
  account, so it was not run automatically.

## 3. Mobile layout

**How it was tested:** `e2e/mobile.spec.js` opens 13 pages at 360 px (small Android) and
390 px (iPhone) with touch turned on, and looks for anything wider than the screen. It also
runs the main flows on a phone. Screenshots are saved in `test-results/mobile/`.

```sh
BASE_URL=https://chalkline-three.vercel.app npx playwright test e2e/mobile.spec.js
```

**Result:** 24 of 31 checks pass. Drawing with a finger, finger-drawn strokes surviving a
reload, building a quiz, taking a quiz and the landing menu all work on a phone.

| #   | Page                   | Width       | Problem                                                                                                                             | Found by    |
| --- | ---------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| 3a  | All app pages          | 360 and 390 | The header links scroll sideways and start cut off: "Boards" is hidden and "Decks" shows as "s". Nothing shows there is more.       | Screenshots |
| 3b  | Landing `/`            | 360         | The hero (heading, text, buttons) is 12 px wider than the screen, so the page can be dragged sideways.                              | Test        |
| 3c  | Progress `/dashboard`  | 360         | The streak, goal and week cards are 379 px wide; the page zooms out to fit them.                                                    | Test        |
| 3d  | Quiz builder `/q/<id>` | 360         | The "Ignore capital letters / accents" row and the "Customize · Homework link · Run live" buttons are 16 px too wide.               | Test        |
| 3e  | Board `/b/<id>`        | 360 and 390 | "Sign in" in the top bar runs off the right edge (shows as "Si in" at 360 px).                                                      | Test        |
| 3f  | Board `/b/<id>`        | 390         | Undo and Redo are at the far end of the toolbar, off screen (x = 523 px on a 390 px phone). You have to scroll the toolbar to undo. | Test        |
| 3g  | Deck `/d/<id>`         | 390         | "Study (2 due)" wraps onto two lines, and the Study button could not be tapped in the test (the Games link was reported on top).    | Test        |
| 3h  | Deck `/d/<id>`         | 360 and 390 | "Connecting…" was still shown a second after cards were added.                                                                      | Screenshots |

**To do:**

- 3a: on phones, swap the header links for a menu button (as the landing page already does),
  or a bottom tab bar for Boards, Decks, Quizzes and Progress.
- 3b, 3c, 3d: find the fixed widths or `min-w` that cause it; let rows wrap (`flex-wrap`) and
  cards use `w-full`.
- 3e: on phones, show only the account icon in the board top bar, or move Sign in into a menu.
- 3f: on phones, keep Undo and Redo in a small fixed group (for example next to the zoom
  controls) instead of at the end of the scrolling toolbar.
- 3g: shorten the label on phones ("Study · 2") and stop the buttons wrapping into each other.
- 3h: hide "Connecting…" once connected, or show it only after a few seconds.
- Run `e2e/mobile.spec.js` in CI so new pages are checked too.

**Done when:** all 31 checks in `e2e/mobile.spec.js` pass.

**Status (7 December 2026, local, not deployed):** fixed. All 32 checks pass against the local
dev servers (one check was added for the new phone menu).

- 3a: on phones the header shows the logo, Sign in and a menu button
  ([PhoneMenu.js](apps/web/components/PhoneMenu.js)); the menu marks the current page and
  closes after a choice.
- 3b: the hero heading is 34 px on screens under 400 px.
- 3c: the dashboard cards can shrink, and the goal row wraps.
- 3d: the quiz settings and buttons wrap.
- 3e: the board top bar shows only the status dot on phones (the word stays for screen
  readers), so Sign in fits.
- 3f: on phones Undo, Redo and colour come first in the toolbar. Trade-off: Text, shapes and
  notes are now one swipe along the bar.
- 3g: the deck title takes its own line on phones; the buttons wrap; Study shows the due count
  as a small badge.
- 3h: not changed. It only shows while the deck connects; cards were counted correctly.

## 4. Boards are not getting saved

**What the test found:** board contents **are** saved. A board drawn on a phone as a guest
still had its stroke after a reload (`e2e/mobile.spec.js`, "draw on a board with a finger").
What is missing is the list: **a guest's boards never appear in My boards**. The test "a guest
board shows up in My boards" fails: `/boards` shows only "Sign in to keep a list of your
boards". So a guest who closes the tab has no way back to the board unless they kept the link.

Why, in the code:

- Decks and quizzes keep a list of what this browser opened (`useMyItems` in
  [localStore.js:95](apps/web/lib/localStore.js#L95)); boards do not.
  [MyBoards.js](apps/web/components/MyBoards.js) only lists boards saved to an account.
- A signed-in person who opens a board link from somewhere other than "New board" or a template
  (for example a board they started as a guest) gets the board only after pressing "Save to my
  boards". On phones that button has no label, just a bookmark icon
  ([TopBar.js:92-104](apps/web/components/TopBar.js#L92-L104)), so it is easy to miss.
- On "New board", if saving to the account fails, the board still opens and the error only goes
  to the browser console ([NewBoardButton.js:29](apps/web/components/NewBoardButton.js#L29)).

**To do:**

- Remember boards opened in this browser, as decks already do, and show them in My boards for
  guests, with a note: "Saved in this browser. Sign in to keep them on every device."
- At sign-in, move those boards into the account (guest decks already move over).
- For signed-in people, save a board they started automatically instead of waiting for the
  bookmark button, or show a clear "Not saved" label next to it.
- Show an error on screen when saving a new board fails.
- **Needs checking with a real account:** sign in, start a board from the landing page, draw,
  open My boards on another device. Automated tests cannot create accounts here, so this was
  not run.

**Done when:** "a guest board shows up in My boards" passes, and a signed-in person's boards
show on every device.

**Status (8 December 2026, local, not deployed):** fixed.

- Done: every board opened in this browser is remembered and listed in My boards, marked "In
  this browser", with a note for guests to sign in. The test now passes.
- Done: at sign-in the guest's board list moves into the account's list in this browser.
- Done: a signed-in person who opens a board this browser started has it saved to their
  account automatically. The server still refuses boards someone else started; those stay
  "In this browser", and the Save button stays.
- Done (8 December 2026): at sign-in, every board, deck and quiz this browser started is saved
  to the account in the background, 3 at a time, waiting a minute and retrying if the server's
  rate limit is hit. Boards someone else already saved are joined instead. The lists reload
  when it finishes. Anything it misses is still saved when next opened.
- Done (8 December 2026): if "New board" can't save the board, the board still opens and tries
  again once connected. If that fails too, the board shows a dismissible message saying why
  and pointing to "Save to my boards". A refusal (board started in another browser, or saved
  by someone else) stays quiet as before.
- Checked with real accounts (8 December 2026): `E2E_SUPABASE=1 npx playwright test
e2e/accounts.spec.js` passes, including two new tests: a guest's board and deck are saved to
  the account at sign-in, and a "New board" that could not be saved says so on the board. The
  test accounts are deleted afterwards. The tutor invite test is skipped until migration 0008
  is run.

## 5. Turn a document into flashcards

**Now:** cards are added one at a time in the deck editor
([DeckEditor.js](apps/web/components/DeckEditor.js)). There is no import.

**To do (in two steps):**

1. **Paste or upload text.** An "Import" button on the deck page that takes pasted text or a
   `.txt`, `.csv`, `.docx` or `.pdf` file and finds question and answer pairs, such as
   `Q: … / A: …`, `question - answer`, `question: answer`, a two-column table, or numbered
   questions followed by answers. Show the cards found in a preview the user can edit, then add
   them all at once. This runs in the browser and costs nothing.
2. **Any document (later).** For notes without a clear Q and A format, an option that asks an
   AI model on the server to write the cards. Needs an API key, a size limit and a cost limit
   per user.

**Done when:** a teacher can upload a Word file of 20 questions and answers and get a 20-card
deck in under a minute.

**Status (8 December 2026, local, not deployed):** step 1 done; step 2 (AI) not started.

- "Import" on the deck page opens [ImportCards.js](apps/web/components/ImportCards.js): paste
  text, or choose or drop a `.txt`, `.md`, `.csv`, `.tsv`, `.docx` or `.pdf` file. The cards
  found are shown and can be edited, left out or swapped front to back, then are added in one
  change. Up to 500 cards per import.
- Formats: `Q:`/`A:` labels; tables (header rows such as "Question | Answer" or "English |
  Spanish" are skipped, a "Category" column is kept); numbered questions with answers below;
  one card per line (`-`, `:`, `=`, `|`, tab, or `? `); question lines ending in "?"
  ([cardImport.js](packages/shared/src/cardImport.js)).
- Files are read in the browser ([cardImportFiles.js](apps/web/lib/cardImportFiles.js)). Word
  files are unzipped with the browser's own `DecompressionStream`, keeping Word's list
  numbering and tables. PDFs use `pdfjs-dist`, loaded only when a PDF is chosen; scanned PDFs
  have no text and say so. Old `.doc` files are refused with a hint to save as `.docx`.
- Tests: `packages/shared/src/cardImport.test.js`, `e2e/import.spec.js` (a 20-question Word
  file, a Word table, a PDF and pasted text).

## 6. Sharing the journal with a tutor

**Now:** after a study session the journal form has a "Share with the deck owner" box
([JournalForm.js:96](apps/web/components/JournalForm.js#L96)). If ticked, the tutor sees the
entry on their Progress page under "Your students". This is hard to find and often does not
work:

- The journal form only appears at the end of a flashcard study session
  ([StudySession.js:175](apps/web/components/StudySession.js#L175)), not after a quiz or a
  board lesson, and not from the Progress page.
- The student must be signed in; guests see "Private to this browser. Sign in to share."
- The entry goes to whoever **saved the deck to their account**. If the tutor made the deck as a
  guest, or the student made their own deck, nobody receives it, and the student is not told.
- The tutor gets no notice; they have to open Progress to see it.

**To do:**

- Let a student write a journal entry from the Progress page and after a quiz, and choose which
  tutor to share it with.
- Add a "My tutors" link: the tutor sends a link, the student opens it once, and from then on
  "Share with my tutor" works for all of that student's entries, whatever deck they were about.
- Tell the student exactly who will see the entry ("Shared with Ms Shah"), or why it cannot be
  shared.
- Show tutors a count of new shared entries in the header, and optionally email them.

**Done when:** a student can share an entry in two taps, and the tutor sees it without going
looking for it.

**Status (8 December 2026, local, not deployed):** done, including emails; not yet checked
with real accounts (needs migrations 0008 and 0010).

- **Needs migration
  [`0008_tutors_and_journal_sharing.sql`](supabase/migrations/0008_tutors_and_journal_sharing.sql).**
  Until it is run, Progress says "Tutor links are not switched on yet", and the journal form
  still offers sharing with whoever made the deck or quiz, as before.
- Tutors: Progress → Tutors → "Get my invite link" gives `/join/<code>`
  ([JoinTutor.js](apps/web/components/JoinTutor.js)). "New link" makes the old one stop
  working. A student who opens it and signs in presses "Add … as my tutor", once. Either side
  can end the link; the tutor then stops seeing that student's entries.
- The journal form appears after a flashcard session, after a homework or live quiz, and from
  "Write an entry" on Progress. "Who can read it?" lists the student's tutors by name and the
  person who made the deck or quiz; the last choice is remembered. It says "Shared with Ms
  Shah", or, when there is nobody to share with, how to fix that (sign in, or open your
  tutor's link).
- Each entry on Progress has the same choice, so it can be shared or made private later.
- The database refuses sharing with anyone who is not the student's tutor, and refuses making
  yourself someone's student without their link.
- Tutors see a count of new shared entries next to Progress in the header (a dot on the phone
  menu). Opening Progress clears it and marks those entries "New" (`profiles.journal_seen_at`).
- **Emails to tutors (8 December 2026):** the sync server checks every 15 minutes and sends a
  tutor one email, "Riya and Sam shared 3 journal entries with you", with a link to Progress.
  It holds names and a count only, never what was written. At most one a day per tutor; entries
  already seen on Progress, under 30 minutes old or over 7 days old are left out. Tutors can
  turn it off on Progress ("Email me when students share journal entries") or with the link in
  the email ([emails.js](apps/sync/src/emails.js)).
  - **Needs migration
    [`0010_journal_emails.sql`](supabase/migrations/0010_journal_emails.sql)** (it uses 0008's
    tables, so run 0008 first).
  - **Sent from a Gmail account** (free, about 500 a day). On Railway, set `GMAIL_USER`,
    `GMAIL_APP_PASSWORD` (Google Account → Security → 2-Step Verification → App passwords)
    and `WEB_URL=https://chalkline-three.vercel.app`. Railway gives the server's own address
    itself (`RAILWAY_PUBLIC_DOMAIN`). Until all are set the server logs "Journal emails off"
    and `/api/status` reports `emails: false`.
  - Emails come from that Gmail address (shown as "Chalkline"). A domain of our own would
    look more trustworthy and land in spam less often; switch later if needed.
- Tests: `e2e/progress.spec.js`, `e2e/quizzes.spec.js` (journal after a quiz),
  `apps/sync/src/emails.test.js`, and two tests in `e2e/accounts.spec.js` (the tutor flow,
  and who is due an email) that skip until migrations 0008 and 0010 are run.

## 7. Tutors cannot see quiz answers

**Now:** students' answers are stored. `quiz_results.responses` holds every answer
([0003 migration, line 29](supabase/migrations/0003_quizzes_journal_streaks.sql#L29)). But the
tutor's view only reads the score: `listStudentResults` selects `score` and `total`, not
`responses` ([journal.js:90-96](apps/web/lib/journal.js#L90-L96)), and Progress shows one line
per student ([Dashboard.js:352-357](apps/web/components/Dashboard.js#L352-L357)).

Also:

- Homework from **guest** students is marked but not saved, so the tutor never sees it.
- During a live quiz the host screen does show each student's answer
  ([HostLive.js:177](apps/web/components/quiz/HostLive.js#L177)), but it is gone once the quiz
  ends.

**To do:**

- A results page per quiz for its owner (`/q/<id>/results`): a table of students × questions,
  each answer right or wrong, the student's answer next to the right one, and how many got each
  question right.
- Click a student to see their whole attempt.
- Ask guests for a name before homework and save their result under that name, so tutors see
  every attempt.
- Optional: CSV download.

**Done when:** a tutor can open a quiz and see what every student answered on every question.

**Status (7 December 2026, local, not deployed):** fixed, including CSV download (added 8 December).

- New page `/q/<id>/results` (a "Results" button in the quiz builder; rows under "Your students"
  on Progress link to it). It shows how each question went across the class, and each
  attempt with every answer, ticks, part marks and the right answer. Only the quiz owner or
  the browser that made the quiz can open it (`GET /api/quiz/<id>/results` on the sync
  server; it never makes the asker the quiz creator).
- Guests who type their name hand in homework, and guests in a live quiz are saved too.
  Guests still never see the right answers.
- **Needs migration
  [`0006_guest_quiz_results.sql`](supabase/migrations/0006_guest_quiz_results.sql)** for guest
  results. Until it is run, guests get a practice try, as before, and are told why.
  `/api/status` reports `guestResults`.
- **CSV download (8 December 2026):** "Download CSV" on `/q/<id>/results` saves every attempt,
  made in the browser ([resultsCsv.js](packages/shared/src/resultsCsv.js)). One row per
  attempt (name, guest, homework or live, handed in, late, score, out of, percent), then each
  question's answer and mark (0 to 1, with part marks); the first row holds the right answers.
  UTF-8 with a byte order mark, so Excel shows accents. Answers that a spreadsheet would run as
  a formula (`=`, `+`, `-`, `@`) are written with a `'` in front. Tests:
  `packages/shared/src/resultsCsv.test.js`, `e2e/results-csv.spec.js`.

## 8. Tour for first-time users

**Now:** there is a Help button ([HelpButton.js](apps/web/components/HelpButton.js)) but no
tour; new users land on an empty board or list with no guidance.

**To do:**

- A short tour (4 to 6 steps) the first time someone opens a board: tools, drawing, sharing,
  replay. A separate short tour for the first deck and the first quiz.
- Skip and "Don't show again"; remember it in the browser, and in the profile for signed-in
  people (`profiles.tour_done`).
- A "Take the tour again" item in the Help menu.
- Must work on phones (point at the bottom toolbar, not off-screen elements). A small library
  such as Driver.js (no native binaries) is enough.

**Done when:** a first-time visitor sees the tour once, and can replay it from Help.

**Status (8 December 2026, local, not deployed):** done.

- [lib/tour.js](apps/web/lib/tour.js), with Driver.js (MIT, no dependencies), loaded only when
  a tour starts. Three tours: the first board (6 steps: welcome, tools, pen, colour, share,
  replay), the first empty deck (title, add cards, import, study) and the first empty quiz
  (title, question types, homework link, run live).
- Steps whose button is not on screen are left out, so on phones the tour points only at
  things you can see.
- Shown once. "Skip tour", ×, Escape or Done all count as done. Kept in the browser, and in
  `profiles.tours_done` for signed-in people (**needs migration
  [`0009_tours_done.sql`](supabase/migrations/0009_tours_done.sql)**; until then it is kept
  per browser only).
- Help has "Take the tour again". Deck and quiz pages now have the Help button too. On a
  board, Help is hidden on phones (as before), so the board tour cannot be replayed there.
- Automated browsers (`navigator.webdriver`) do not get tours, so other tests are not
  blocked; `e2e/tour.spec.js` switches them on.

## 9. Pagination

**Now:** lists either load everything or stop at a fixed number with no way to see more:

| List                              | Limit now                                     | Where                                                                                                     |
| --------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| My boards, decks, quizzes         | No limit: loads every row at once             | [rooms.js:28-37](apps/web/lib/rooms.js#L28-L37)                                                           |
| My journal entries                | 50, older ones are never shown                | [journal.js:58](apps/web/lib/journal.js#L58)                                                              |
| Journal entries shared with tutor | 50                                            | [journal.js:73](apps/web/lib/journal.js#L73)                                                              |
| Students' quiz results            | 50 loaded, 15 shown                           | [journal.js:101](apps/web/lib/journal.js#L101), [Dashboard.js:357](apps/web/components/Dashboard.js#L357) |
| My quiz scores                    | 50 loaded, 10 shown                           | [results.js:44](apps/web/lib/results.js#L44), [Dashboard.js:299](apps/web/components/Dashboard.js#L299)   |
| Cards in a deck                   | All cards drawn at once (slow for 500+ cards) | [DeckEditor.js](apps/web/components/DeckEditor.js)                                                        |

**To do:**

- Use Supabase `.range(from, to)` with a page size of 20 and a "Load more" button (better on
  phones than numbered pages) for boards, decks, quizzes, journal and results.
- Add search to My boards, decks and quizzes once there are more than 20.
- In the deck editor, show 50 cards at a time.

**Done when:** a user with 200 boards and 200 journal entries can reach all of them, and the
first page loads as fast as it does with 5.

**Status (8 December 2026, local, not deployed):** done; no migration needed.

- My boards, Flashcards and Quizzes: the account's list is loaded 20 at a time with
  `.range()` and a total ("Showing 20 of 134"), then "Load more". Rooms opened only in this
  browser are a separate part, also 20 at a time; which of them are already in the account is
  now asked of the database, not worked out from the rows loaded so far.
- A search box (by title) appears once there are more than 20; the account is searched in the
  database (`ilike`), this browser's list in the browser.
- Progress: quiz scores, journal entries, students' scores and entries shared with you show
  10 at a time with "Load more" (10, not 20, to keep the cards short). Nothing is cut off any
  more. Changing who can read an entry updates it in place, without reloading the list.
- Deck editor: 50 cards at a time, with "Showing 50 of 600" and "Load more".
- Shared pieces: [paging.js](apps/web/lib/paging.js) (`usePaged`),
  [useRoomList.js](apps/web/lib/useRoomList.js), [LoadMore.js](apps/web/components/LoadMore.js),
  [ListSearch.js](apps/web/components/ListSearch.js).
- Limit left: the account list still asks for the ids of every room the person has joined
  first (`room_members`), so someone who joined thousands of boards sends a long query. A
  database view or function would fix that if it ever matters.
- Tests: `e2e/pagination.spec.js` (guests' lists of decks, boards, journal and scores, and a
  60-card deck). Paging the account's lists needs a real account, so it was not run.

---

## Suggested order

1. #1 Remove Google (small, quick).
2. #3 Mobile fixes and #4 Boards in My boards (the most visible problems).
3. #7 Quiz answers for tutors and #6 Journal sharing (both about what tutors can see).
4. #9 Pagination.
5. #8 Tour, #2 Avatars, #5 Import flashcards.
