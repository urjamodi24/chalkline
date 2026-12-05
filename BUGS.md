# Chalkline bug list

Tested on 4 December 2026 against the live site, https://chalkline-three.vercel.app, and the
sync server on Railway (`wss://chalklinesync-production.up.railway.app`), at commit `fe62132`.

## Fix status (4 December 2026, not deployed yet)

All 21 are fixed in the working copy. #1, #3, #7 and #12 are fully closed only after migration
[`0004`](supabase/migrations/0004_server_owned_quizzes_and_keys.sql) is run in Supabase; until
then the sync server falls back to the old, open behaviour. Nothing is live until it is deployed.

| #   | Fix                                                                                                      |
| --- | -------------------------------------------------------------------------------------------------------- |
| 1   | Each room has a secret creator key; only its creator or owner can open the quiz builder.                 |
| 2   | Live quizzes run on the sync server (`/live/<id>`); only the creator can host; ids come from the server. |
| 3   | The take page gets questions without answers; the server marks them and saves the result.                |
| 4   | Load and save failures close that room with 1011; the server stays up. Oversized messages too.           |
| 5   | The server keeps the live quiz state, so a tutor refresh picks up where it was.                          |
| 6   | Scores are kept per student on the server and saved for signed-in students who left.                     |
| 7   | Saving a room to an account needs its creator key (`/api/claim`); direct inserts are refused.            |
| 8   | Browser data is kept per account; guest data moves into the account once at sign-in.                     |
| 9   | Daily activity is added to on the server (`log_activity`), never overwritten.                            |
| 10  | Header, landing nav and board toolbar fit a phone; the toolbar fades where it scrolls.                   |
| 11  | Bad links show "This link doesn't work"; slow connections say so after 15 seconds.                       |
| 12  | One homework attempt per signed-in student (unique index and server check).                              |
| 13  | Hand-in errors are shown; the result says whether the tutor can see it.                                  |
| 14  | Answers live on the server; after a refresh the sent answer shows and cannot be resent.                  |
| 15  | The server re-checks access every 30 seconds and disconnects people who lost it.                         |
| 16  | Study sessions skip cards deleted mid-session.                                                           |
| 17  | Name and colour changes update presence without reconnecting.                                            |
| 18  | The speed round needs four cards with different answers.                                                 |
| 19  | 2 MB message limit, 50 connections and 120 API requests per minute per IP. Room count is not capped.     |
| 20  | The token goes in a WebSocket subprotocol, not the URL.                                                  |
| 21  | quizzes.spec.js re-saved as UTF-8; test-room cleanup script (`npm run cleanup:test-rooms`).              |

## How it was tested

| Check                                                                                                        | Result                                                                                                     |
| ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Unit tests (`npm test`)                                                                                      | 53 of 53 pass                                                                                              |
| Existing e2e suite against the live site (`BASE_URL=https://chalkline-three.vercel.app npx playwright test`) | 8 pass, 2 skipped (`accounts.spec.js` needs `E2E_SUPABASE=1` and creates real accounts, so it was not run) |
| Extra e2e probes against the live site (guest users, Edge)                                                   | Found bugs 1 to 6, 10, 11 and 12 below                                                                     |
| Code review of the sync server, the web app and the SQL migrations                                           | Found the rest                                                                                             |

**Live** means it was reproduced on the live site. **Code** means it was found by reading the
code and not reproduced live, usually because reproducing it needs real accounts or a Supabase
outage.

All features in the feature list load and work on the happy path. The bugs are in permissions,
live quizzes, error handling, data syncing and mobile layout.

## Summary

| #   | Severity | Area        | Bug                                                                                              | Found by |
| --- | -------- | ----------- | ------------------------------------------------------------------------------------------------ | -------- |
| 1   | Critical | Quizzes     | Anyone with a quiz link can open the builder and change questions and answers                    | Live     |
| 2   | Critical | Live quiz   | Anyone can fake the tutor or a student in a live quiz                                            | Live     |
| 3   | Critical | Quizzes     | Students see the answer key and can save any score they like                                     | Code     |
| 4   | High     | Sync server | A single failed Supabase save or load crashes the whole sync server                              | Code     |
| 5   | High     | Live quiz   | Refreshing the tutor's page restarts the quiz for everyone and loses all answers                 | Live     |
| 6   | High     | Live quiz   | A student who drops out and comes back sees 0, and their result is not saved                     | Live     |
| 7   | High     | Accounts    | A signed-in user can take over someone else's unsaved board and lock them out                    | Code     |
| 8   | High     | Progress    | Progress, streaks and journal from one account leak into the next account on the same browser    | Code     |
| 9   | Medium   | Progress    | Studying on two devices on the same day counts only one device and can lower the count           | Code     |
| 10  | Medium   | Mobile      | Every page is wider than a phone screen; nav links and board buttons are cut off                 | Live     |
| 11  | Medium   | Routing     | A bad board, deck or quiz link shows "Connecting…" or "Loading…" forever                         | Live     |
| 12  | Medium   | Homework    | Homework can be resubmitted as often as the student likes                                        | Live     |
| 13  | Medium   | Homework    | If saving a homework score fails, the student is told nothing                                    | Code     |
| 14  | Medium   | Live quiz   | A student who refreshes can press "Send answer" again; the second answer is silently ignored     | Live     |
| 15  | Medium   | Sharing     | Making a board private, or removing a member, does not kick out people already in it             | Code     |
| 16  | Low      | Study       | Deleting a card while someone is studying ends their session early                               | Code     |
| 17  | Low      | Board       | Changing your display name or colour reconnects the board and clears undo history                | Code     |
| 18  | Low      | Games       | The speed round can show fewer than 4 choices                                                    | Code     |
| 19  | Low      | Sync server | Guests can create unlimited rooms in the database; no size limits                                | Code     |
| 20  | Low      | Security    | The sign-in token is sent in the WebSocket URL                                                   | Code     |
| 21  | Low      | Tests       | `e2e/quizzes.spec.js` has garbled characters, and e2e runs leave test rooms in the live database | Code     |

---

## Critical

### 1. Anyone with a quiz link can open the builder and change questions and answers (Live)

The tutor sends students `/q/<id>/take` or `/q/<id>/live`. If a student deletes `/take` from the
address, they get the full quiz builder and can edit or delete questions, change the right
answers and change the due date. Changes reach the tutor's screen live.

- **Reproduce:** make a quiz as tutor A. In another browser, open `/q/<id>` and type in a
  question. Tutor A's builder shows the change straight away.
- **Same problem:** `/q/<id>/host` is open to anyone too (see bug 2), and any student given a
  deck link can edit or delete the tutor's cards.
- **Where:** [QuizRoute.js:10](apps/web/components/quiz/QuizRoute.js#L10) shows every screen to
  everyone. [supabase.js:91](apps/sync/src/supabase.js#L91) lets anyone write to a room whose
  visibility is `link`, and the sync server has no read-only mode.
- **Fix idea:** add a "view only" role. The sync server would drop document updates from people
  who are not the owner or an editor. The builder and host screens would be shown only to the
  owner.

### 2. Anyone can fake the tutor or a student in a live quiz (Live)

The live quiz runs on a public Supabase Realtime channel, `live-quiz-<quiz id>`, with no checks.
The publishable key is in the site's JavaScript, so anyone can join the channel and:

- send `state` messages: end the quiz, jump to any question, or hand out fake scores to every
  student,
- send `answer` messages with any `studentId`, which answers for another student (the first
  answer counts, so the real student's answer is then ignored),
- take the `host` presence key.

- **Reproduce (done live):** a tutor started a quiz and a student joined. A 15-line Node script
  using only the public key sent one `answer` and one `state` message. The student's screen
  jumped to "Your score 99 / 2" while the tutor was still on question 1.
- **Where:** [useLiveQuiz.js:71](apps/web/lib/useLiveQuiz.js#L71) and
  [useLiveQuiz.js:126](apps/web/lib/useLiveQuiz.js#L126) trust every message on the channel.
- **Fix idea:** use private Realtime channels with RLS on `realtime.messages`, so only the quiz
  owner can send `state` and each student can only send answers as themselves. Students should
  also ignore `state` messages unless they come from the host. A simpler option is to move live
  quizzes onto the sync server, which already knows who owns the room.

### 3. Students see the answer key and can save any score they like (Code)

- **Answer key:** to take a quiz, the browser loads the whole quiz document, including `answer`,
  `alternatives` and the matching pairs. Any student can read the answers in DevTools before
  submitting.
- **Scores:** the browser marks the quiz and inserts its own score into `quiz_results`. The RLS
  policy ([0003_quizzes_journal_streaks.sql:41](supabase/migrations/0003_quizzes_journal_streaks.sql#L41))
  only checks `user_id = auth.uid()`. A signed-in student can insert `score = total` for any quiz
  with one call from the console, as many times as they like. The tutor's progress page then
  shows full marks.
- **Fix idea:** mark the quiz on the server, for example in a Supabase Edge Function or a
  Postgres function that reads the quiz from `room_states`. Students should only be sent the
  questions without answers, and direct inserts into `quiz_results` from the browser should be
  removed.

## High

### 4. A single failed Supabase save or load crashes the whole sync server (Code)

Node 22 stops the process when a promise rejection is not handled.

- When the last person leaves a room, [server.js:120](apps/sync/src/server.js#L120) calls
  `store.saveNow(...).finally(...)` with no `.catch`. `saveNow` throws whenever Supabase returns
  an error ([supabase.js:43](apps/sync/src/supabase.js#L43)), for example on a timeout, a rate
  limit or a short outage. That crashes the server.
- If loading a room fails ([server.js:64](apps/sync/src/server.js#L64)), `await room.ready` at
  [server.js:213](apps/sync/src/server.js#L213) throws inside the connection handler, which also
  crashes the server.

Railway restarts it, but every board, deck and quiz loses its connection, and changes not yet
saved in other rooms are lost.

- **Fix idea:** add `.catch` to both. On a failed load, close the connection with `1011` and
  remove the room from `rooms`, so the next try loads it again. Add a
  `process.on('unhandledRejection')` logger as a safety net.

### 5. Refreshing the tutor's page restarts the quiz for everyone and loses all answers (Live)

The quiz's progress (current question, every student's answers) lives only in the tutor's open
tab. After a refresh, the host page starts in the lobby again and tells every student to go back
to the lobby.

- **Reproduce (done live):** start a live quiz, have a student answer, then refresh the tutor's
  tab. The tutor sees "Start quiz" and the student sees "Waiting…". The answers are gone.
- **Same problem:** if the tutor opens the host page in two tabs, the two tabs send conflicting
  states.
- **Where:** [useLiveQuiz.js:28-36](apps/web/lib/useLiveQuiz.js#L28-L36).
- **Fix idea:** keep the live state, including answers, in the quiz's Yjs document or a table,
  not in React state.

### 6. A student who drops out and comes back sees 0, and their result is not saved (Live)

When the tutor presses Finish, scores are only sent for students who are online at that moment.
Anyone who closed the tab, lost Wi-Fi or rejoined late gets no score. The student page shows
`myScore ?? 0`, and because the score is `undefined`, `saveResult` never runs.

- **Reproduce (done live):** a student answered question 1 correctly and closed the tab during
  question 2. The tutor finished, and the student reopened the link. The tutor's list showed
  "Dee 1/2", but the student saw "Your score 0 / 2".
- **Where:** [HostLive.js:45-48](apps/web/components/quiz/HostLive.js#L45-L48) and
  [StudentLive.js:116](apps/web/components/quiz/StudentLive.js#L116).
- **Fix idea:** work out scores from everyone who answered, not from who is online now. Show
  "You were not here when the quiz ended" instead of 0.

### 7. A signed-in user can take over someone else's unsaved board and lock them out (Code)

Guest boards and boards not yet saved have no row in `rooms`. The insert policy
([0001_rooms_and_progress.sql:84](supabase/migrations/0001_rooms_and_progress.sql#L84)) lets any
signed-in user insert a `rooms` row with any free id. Someone who knows a board link can therefore
"save" it to their own account, make it private, and the people actually using it get "This board
is private". The same applies to unsaved decks and quizzes.

- **Fix idea:** only let someone claim an id when its `room_states` is empty, or when they are
  connected to it. Alternatively, make the person who creates a room its owner at creation time.

### 8. Progress, streaks and journal from one account leak into the next account on the same browser (Code)

Local data is stored under keys that do not include the user:
`chalkline:progress:<deck>` ([progress.js:9](apps/web/lib/progress.js#L9)), `chalkline:activity`,
`chalkline:goal`, `chalkline:quiz-results` and `chalkline:journal`. Signing out does not clear
them. When the next person signs in on that browser, the "merge with account" code uploads the
first person's card progress and daily activity into the second person's account.

This happens on any shared computer, such as a school lab, a family laptop or a tutor testing a
student account.

- **Fix idea:** only merge guest data once, into the first account that signs in. Afterwards,
  key local data by user id, or clear it on sign-out.

## Medium

### 9. Studying on two devices on the same day counts only one device and can lower the count (Code)

The activity merge takes the larger of the two numbers for each day
([activity.js:64](apps/web/lib/activity.js#L64)), not the sum. Each review then upserts the local
day total ([activity.js:96](apps/web/lib/activity.js#L96)).

- **Example:** a student reviews 10 cards on a laptop, then 5 on a phone that already had the
  page open. The phone writes `cards: 5`, so the account now has 5, not 15. The daily goal and
  streak can look missed.
- **Fix idea:** add to the count in the database, for example with an
  `increment_activity(day, cards, seconds)` Postgres function, instead of writing totals.

### 10. Every page is wider than a phone screen; nav links and board buttons are cut off (Live)

At 390 px wide (iPhone size), the home, quizzes and dashboard pages are 539 px wide, so they
scroll sideways.

- **Header:** "Progress" and "Sign in" are off-screen, so a phone user cannot see how to sign in.
- **Board:** the toolbar is cut off on both sides, and the Share button is half off-screen.
- **Where:** [AppHeader.js](apps/web/components/AppHeader.js) needs a collapsed or menu layout on
  small screens. [Toolbar.js](apps/web/components/Toolbar.js) and
  [TopBar.js](apps/web/components/TopBar.js) need to wrap or scroll.

### 11. A bad board, deck or quiz link shows "Connecting…" or "Loading…" forever (Live)

The sync server rejects room ids that are not 1 to 64 characters of `a-z A-Z 0-9 _ -` (close code
`1008`). The browser keeps retrying and never shows an error.

- **Reproduce (done live):** a 70-character id, or `/d/abc%20def/study`. Boards stay on
  "Connecting…", decks on "Connecting…" or "Loading the deck…", and quizzes on "Loading the
  quiz…".
- The same thing happens when the sync server is down: there is no "Can't reach the server"
  message.
- **Fix idea:** check the id in the page and show a 404. Close bad ids with a 44xx code, which
  y-websocket treats as final. Show an error after about 15 seconds without a connection.

### 12. Homework can be resubmitted as often as the student likes (Live)

After submitting, the student can reload the page and submit again; each try is saved as a new
result. The student also sees the right answers after the first try, so the second try scores
100%. The tutor sees every try with no sign of which came first.

- **Reproduce (done live):** submit, reload, submit again.
- **Also:** the quiz can be submitted with nothing answered and with no confirmation.
- **Fix idea:** allow one result per student per homework quiz with a unique index on
  `(user_id, quiz_id)` where `mode = 'homework'`, or let the tutor choose how many tries are
  allowed. Ask "You have N unanswered questions. Submit anyway?" before submitting.

### 13. If saving a homework score fails, the student is told nothing (Code)

`saveResult` returns an error message, but [TakeQuiz.js:58](apps/web/components/quiz/TakeQuiz.js#L58)
ignores it. If the insert fails, for example because the session expired or the network dropped,
the student sees their score and thinks the tutor has it, but the tutor never does. The live quiz
has the same problem in [StudentLive.js](apps/web/components/quiz/StudentLive.js).

### 14. A student who refreshes can press "Send answer" again; the second answer is silently ignored (Live)

After a refresh, the "already sent" list is empty, so the Send button comes back. The tutor's page
keeps the first answer and drops the second, so the student believes they changed their answer
when they did not.

- **Reproduce (done live):** a student sends an answer, reloads, and sees "Send answer" again on
  the same question.
- **Also:** answers do not wait for a reply from the tutor's page. If the message is lost, the
  student still sees "Answer sent".

### 15. Making a board private, or removing a member, does not kick out people already in it (Code)

The sync server checks access only when someone connects ([server.js](apps/sync/src/server.js),
connection handler). People already on the board keep reading and editing until they disconnect.

## Low

### 16. Deleting a card while someone is studying ends their session early (Code)

Decks are edited live. If a card in a student's study queue is deleted, `cards.find(...)` returns
nothing ([StudySession.js:72](apps/web/components/StudySession.js#L72)). The page then shows
"Session complete" even though the queue still has cards left.

### 17. Changing your display name or colour reconnects the board and clears undo history (Code)

`useRoom` reconnects whenever the `user` object changes, and a new object is made whenever the
name or colour changes ([identity.js:68-71](apps/web/lib/identity.js#L68-L71)). Renaming yourself
mid-lesson therefore closes and reopens the board and empties undo/redo. The same reconnect
happens on every board load for people with a custom name, once their profile loads.

- **Fix idea:** reconnect only when `user.id` changes, and update awareness when the name or
  colour changes.

### 18. The speed round can show fewer than 4 choices (Code)

The game needs 4 cards ([DeckGames.js:14](apps/web/components/games/DeckGames.js#L14)), but
`distractors()` skips cards with the same answer. A 4-card deck where two cards share an answer
therefore shows only 2 or 3 buttons. Count distinct answers instead of cards.

### 19. Guests can create unlimited rooms in the database; no size limits (Code)

Any connection to any valid id creates a `room_states` row the first time something is written.
The server has no limit on rooms per IP, on message size (`ws` allows 100 MB by default) or on
document size. A script could fill the Supabase database or use up the server's memory.

- **Fix idea:** set `maxPayload` on the WebSocket server, cap the size of each document, and add
  a simple per-IP connection limit.

### 20. The sign-in token is sent in the WebSocket URL (Code)

`?token=<access token>` can end up in Railway's request logs and any proxy logs. Tokens expire
after an hour, so the risk is small. Sending the token as the first message after connecting
would avoid it.

### 21. Test file problems (Code)

- [e2e/quizzes.spec.js](e2e/quizzes.spec.js) starts with a BOM and has garbled characters, such as
  `meansâ€¦` instead of `means…` and `mÃ¼de` instead of `müde`. The file was saved in the wrong
  encoding at some point. Tests still pass because the same garbled text is typed and checked.
- Running the e2e suite against the live site creates real rooms in the production Supabase
  database (`room_states`), and nothing cleans them up. This testing session added about 15
  throwaway rooms with ids starting `e2e`, `hw`, `lv`, `pr` and `pd`. Point e2e at a separate
  Supabase project, or delete those rows after a run.

## Working as expected

These passed on the live site: shared boards with live cursors, undo/redo, eraser and replay;
mind maps built from the keyboard; flowchart templates with attached arrows; deck editing and
spaced-repetition study; all four deck games; streaks, daily goal and journal (guest); homework
marking (4/5 = 80%); and a 5-question live quiz with two students. The sync server health check
returns 200.

Not tested live: anything that needs a real account (`accounts.spec.js`, private boards, the
tutor progress page and journal sharing), since that creates real users on the production project.
Run `E2E_SUPABASE=1 BASE_URL=https://chalkline-three.vercel.app npx playwright test e2e/accounts.spec.js`
yourself to cover those.
