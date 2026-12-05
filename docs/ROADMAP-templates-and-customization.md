# Roadmap: Templates, Images and Custom Looks

This roadmap covers three things:

1. **Ready-made templates.** Example quizzes, flashcard decks and boards that people can use as they are, copy and change, or open to see how they were built.
2. **Images.** Pictures in multiple-choice questions, in their answer options, and on either side of a flashcard.
3. **Custom looks.** People who make quizzes and decks can choose the background, font and accent colour.

It also covers the new deck games and a cleaner Match the Pairs screen, which come after the three items above.

---

## Where we start from

| Area            | What exists today                                                                                                                       | Where                                                    |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Board templates | Mind map, Flowchart, Pros and cons. They are added onto a board as ordinary board events.                                               | `apps/web/lib/templates.js`                              |
| Decks           | Yjs doc: a `meta` map (title) and a `cards` map of `{ id, front, back, createdAt }`. Text only.                                         | `apps/web/lib/useDeck.js`                                |
| Quizzes         | Yjs doc: a `meta` map (title, grading settings, due date) and a `questions` map. MCQ options are plain strings, 200 characters at most. | `apps/web/lib/useQuiz.js`, `packages/shared/src/quiz.js` |
| Deck games      | Match the pairs, Fill the gap, Spelling scramble, 60-second speed round                                                                 | `apps/web/components/games/DeckGames.js`                 |
| Image upload    | None yet                                                                                                                                | n/a                                                      |
| Themes          | None. Every quiz and deck uses the app's own styles.                                                                                    | n/a                                                      |

**Rule for every phase:** decks and quizzes that already exist must open and look exactly as they do now. Every new field is optional, and leaving it out means the current behaviour.

---

## Phase 1: Template gallery ✅ Done

**Goal:** someone new can open a finished example in one click instead of starting with an empty page.

**Where it lives:**

- Templates: `apps/web/lib/gallery/`, one file per template, listed in `index.js`.
- Copying a template: `apps/web/lib/templateSeed.js`.
- Gallery and preview screens: `apps/web/components/templates/`.
- Routes: `/templates` and `/templates/[templateId]`.
- Tests: `apps/web/lib/gallery/gallery.test.js` (unit) and `e2e/templates.spec.js`.
- The two new board layouts (Brainstorm, Lesson plan) are in `lib/templates.js`, so they also appear in the board's Templates menu.

### 1.1 Template content

- Keep templates as **static data in the repo**, in `apps/web/lib/gallery/` (not `lib/templates/`, which would clash with the existing `lib/templates.js`), one file per template. This needs no database and no migration, and changes to a template go through code review.
- Each file looks like this:
  ```js
  {
    id: 'spanish-verbs',
    kind: 'quiz' | 'deck' | 'board',
    title: 'Basic Spanish Verbs',
    subject: 'Languages',
    level: 'Beginner',
    description: 'Ten common -ar, -er and -ir verbs.',
    howItsMade: [ /* short notes, see 1.3 */ ],
    content: { /* the questions, cards or board events */ }
  }
  ```
- The existing board templates in `templates.js` move into this shape as well, so one gallery lists all three kinds.

**Starter set (9 templates):**

| Quizzes                               | Flashcard decks       | Boards                                                    |
| ------------------------------------- | --------------------- | --------------------------------------------------------- |
| Basic Spanish Verbs (MCQ, gap, match) | Biology 101: the cell | Project Brainstorming                                     |
| World Capitals (MCQ, true/false)      | Times Tables 6 to 9   | Lesson Plan (week view)                                   |
| Fractions Check (number, order)       | Key Historical Dates  | Mind map, Flowchart, Pros and cons (the ones we have now) |

Between them, the quiz templates use **every question type**, so they also show what types exist.

### 1.2 Gallery page

- Route: `/templates`, with tabs **All, Quizzes, Flashcards, Boards** and a filter by subject.
- Each card shows the title, its kind, the subject and the number of questions or cards, plus a small preview.
- Link to the gallery from the Dashboard, the empty Decks, Quizzes and Boards pages, and the "New" buttons ("Start from a template").

### 1.3 Preview and "See how it's made"

- `/templates/[id]` opens a **read-only preview**:
  - a quiz shows the take-quiz view,
  - a deck shows the study view and lets you try a game,
  - a board shows the board, which you can view but not change.
- A **See how it's made** switch shows the builder view instead, still read-only, with short notes next to the parts that matter. For example:
  - "This is a _match_ question. Each row pairs a verb with its meaning. The pairs are shuffled when someone takes it."
  - "The _gap_ answer also accepts `hablo` without the accent, because the 'Ignore accents' setting is on."
  - "These sticky notes are grouped with a frame, so they move together."
- Write the notes in the template's `howItsMade` field, each one pointing at a question, card or board item.

### 1.4 Duplicate and edit

- A **Duplicate & Edit** button creates a new quiz, deck or board that belongs to the user, copies the content into it, and opens it in the editor.
- It uses the same create path as the existing "New" buttons, so guests and signed-in users both work.
- Each copy gets new ids. The copy keeps `meta.fromTemplate = '<id>'` so we can count which templates get used.

**Done when:** a guest can go from the landing page to the gallery, open Biology 101, play a game, press Duplicate & Edit, and change a card. An e2e test covers this.

---

## Phase 2: Images in quizzes and flashcards ✅ Done

**Where it lives:**

- Picture rules (valid sources, size caps, option helpers): `packages/shared/src/images.js`. The sync server has a copy in `apps/sync/src/grading.js`.
- Shrinking and storing pictures: `apps/web/lib/images.js`.
- The picture picker and display: `apps/web/components/ImagePicker.js` and `Picture.js`.
- Storage bucket: `supabase/migrations/0005_media_bucket.sql`. **Run it in Supabase before signed-in uploads will work.** Until then, uploads fall back to keeping the picture inside the quiz or deck.
- Tests: `packages/shared/src/images.test.js`, the picture test in `apps/sync/src/sync.test.js`, and `e2e/images.spec.js`.

**Where the build differs from the plan below:**

- Guests' pictures are kept **inside the quiz or deck** as small data URLs, not in browser storage, so everyone with the link sees them. Each is capped at about 150 KB, and each quiz or deck at about 1.2 MB of them in total, because the sync server takes at most 2 MB per message.
- Guests' pictures are **not** moved to Storage when they sign in. They keep working where they are. This can be added later.
- Only picture files are accepted (PNG, JPEG, WebP, GIF). Picture sources must be https URLs or data URLs of those types, never SVG or `javascript:`, and both the browser and the sync server check this.
- An option may still be blank, as before. It doesn't have to have text or a picture.
- Match the pairs shows pictures on both sides. Fill the gap, spelling scramble and the speed round need the back as text, so they leave out cards whose back is only a picture and say how many.

### 2.1 Storing images

- **Signed-in users:** upload to a Supabase Storage bucket, `media`, with the path `{userId}/{uuid}.webp`. Anyone can read, and a user can only write to their own folder. This needs migration `0005_media_bucket.sql`.
- **Guests:** keep a compressed data URL in local storage, using the existing guest data flow in `guestData.js`. Allow at most about 300 KB per image and 5 MB in total, and show a clear message when the limit is reached. When the guest signs in, their images move to Storage.
- **Before uploading,** shrink the image in the browser to at most 1200 px on the long side and convert it to WebP. Refuse anything that is not an image, and anything over 5 MB before shrinking.
- Every image has a required **alt text** field, with the file name filled in to start, so screen readers have something to read.
- One shared `<ImagePicker>` component handles uploading, pasting from the clipboard, drag and drop, preview, alt text and removing the image. Quizzes and decks both use it.

### 2.2 Images in quiz questions (`packages/shared/src/quiz.js`)

- Every question type gets an optional `image: { src, alt }`.
- For `mcq` and `multi`, an option can be a plain string (as now) **or** an object:
  ```js
  options: z.array(
    z.union([
      z.string().max(200),
      z.object({ text: z.string().max(200).default(''), image: imageSchema.optional() }),
    ]),
  );
  ```
  An option must have text, an image, or both.
- Add a helper `optionText(opt)` / `optionImage(opt)` so grading and display code never have to check which shape an option is. Grading does not change, because answers are still indexes.
- **Builder** (`QuizBuilder.js`): an image button on the question and on each option.
- **Players** (`TakeQuiz.js`, `StudentLive.js`, `HostLive.js`): when any option has an image, show the options as a **2×2 grid of picture cards**. Otherwise keep the current list.
- **Live quizzes:** the sync server sends images to students as URLs only, never the file itself. Check that the server still hides the right answer when options have images (`apps/sync/src/live.js`, `grading.js`).
- **Tests:** schema tests for old quizzes with string options and new ones with object options, and grading tests to show nothing changed.

### 2.3 Images on flashcards (`useDeck.js`)

- Card shape becomes `{ id, front, back, frontImage?, backImage?, createdAt }`.
- The `useDeck` filter must keep cards whose text is empty when they have an image, so a card can be just a picture.
- **Editor** (`DeckEditor.js`): an image button on each side.
- **Study and games:** show the image above the text. Games that need text (Fill the gap, Spelling scramble, Hangman) leave out cards that have no text on the side they use, and say so ("3 picture-only cards were skipped").

**Done when:** a teacher can make an MCQ with four picture options and run it live, and a student can study a deck of picture cards.

---

## Phase 3: Custom looks (themes) ✅ Done

**Where it lives:**

- Theme rules (presets, fonts, checking a saved theme, contrast, turning it into CSS variables): `apps/web/lib/theme.js`, tested in `theme.test.js`.
- The wrapper and the panel: `apps/web/components/theme/ThemeScope.js` and `ThemePanel.js`. The colours are in `apps/web/app/globals.css` under "Quiz and deck themes".
- Saving: `useDeck` (`theme`, `setTheme`) and the quiz's `meta.theme`. The sync server checks the quiz theme and sends it to live players in `apps/sync/src/grading.js` and `live.js`.
- Tests: `e2e/themes.spec.js` and "the quiz look reaches students once" in `apps/sync/src/sync.test.js`.

**Where the build differs from the plan below:**

- Existing screens weren't rewritten to use the variables. Inside a `ThemeScope`, `globals.css` maps the usual stone, white and indigo classes to the theme's colours. A quiz or deck with no theme looks exactly as before.
- Themes have a **surface** colour as well, for cards and panels, so dark and chalkboard looks don't show white boxes.
- Pastel's accent is `#BE185D`, not `#EC4899`, because the pink was below 4.5:1 on white.
- Changes are saved 300 ms after you stop, so dragging a colour picker doesn't flood the sync.
- A live quiz sends its look to each player **once** when they join, as its own message, not with every state update, because a background picture can be large. Theme pictures count toward the 1.2 MB picture limit.
- Template previews show the template's look too (added with row 11).
- Next.js has no way to load a font only when it's used, so the extra fonts (Nunito and Patrick Hand) are not preloaded. The browser fetches them only when a theme uses them.

### 3.1 The theme object

Quizzes and decks share one theme shape, saved in the doc's `meta` map under `theme`. Because it lives in the same Yjs doc, it syncs to everyone like any other change.

```js
theme: {
  preset: 'chalkboard' | 'dark' | 'pastel' | 'classic' | 'custom',
  background: {
    type: 'solid' | 'gradient' | 'pattern' | 'image',
    color: '#FAF8F5',
    gradient: ['#E0E7FF', '#FCE7F3'],   // two colours and an angle
    angle: 135,
    pattern: 'dots' | 'grid' | 'lines' | 'none',
    image: { src, alt },                 // uses the same ImagePicker as Phase 2
    dim: 0.2                             // dark layer over an image so text stays readable
  },
  font: 'sans' | 'serif' | 'rounded' | 'handwritten' | 'mono',
  accent: '#4F46E5',
  // decks only: a different look for each side of the card
  cardFront: { /* same as background */ },
  cardBack:  { /* same as background */ }
}
```

No `theme` means the **Classic** preset, which is today's look.

### 3.2 Presets

| Preset     | Background                                      | Font        | Accent           |
| ---------- | ----------------------------------------------- | ----------- | ---------------- |
| Classic    | Cream `#FAF8F5`                                 | Sans        | Indigo `#4F46E5` |
| Dark Mode  | `#111827`                                       | Sans        | `#818CF8`        |
| Chalkboard | Dark green `#1F3A2E` with a light chalk texture | Handwritten | `#FDE68A`        |
| Pastel     | Lavender to pink gradient                       | Rounded     | `#EC4899`        |
| Paper      | White with ruled lines                          | Serif       | `#2563EB`        |

### 3.3 Theme panel

- A **Customize** button in the quiz builder and deck editor opens a side panel. It has preset swatches at the top, then Background, Font, Accent and (decks only) Card front and back.
- A live preview in the panel shows one question or one card with the theme applied.
- Only the owner and editors can change the theme. Students and players only see it.

### 3.4 Applying the theme

- Turn the theme into **CSS variables** (`--cl-bg`, `--cl-accent`, `--cl-font`, `--cl-card-front`, …) on a `<ThemeScope>` wrapper around the quiz or deck pages and the games. Components use the variables instead of fixed colours.
- Load the fonts with `next/font` and only load the ones actually used.
- **Readability:** text colour is chosen from the background automatically (black or white, whichever has more contrast). The accent colour picker shows a warning when the contrast is below WCAG AA (4.5:1).
- The theme applies in study, games, the take-quiz page, live quiz screens for host and students, and template previews. It **does not** apply to the app's header and navigation, which keep the Chalkline look.

**Done when:** a teacher can choose Chalkboard, upload a background picture for the card fronts, and a student sees that look on their own device right away.

---

## Phase 4: More deck games ✅ Done

**Where it lives:**

- Rules: `packages/shared/src/games.js` (memory tiles and pairs, Hangman state, categories, sorting rounds and checking), tested in `games.test.js`.
- Screens: `apps/web/components/games/MemoryGame.js`, `HangmanGame.js` and `SortingGame.js`. Shared pieces are in `parts.js`. Each game declares which cards it can use in the `GAMES` list in `DeckGames.js`.
- Categories: each card row in the deck editor has a Category box, with suggestions from the deck's other categories, and the new-card form keeps the last category you typed. Template cards keep their categories when copied.
- Tests: "memory flip, hangman and sorting" in `e2e/games.spec.js`.

**Where the build differs from the plan below:**

- The **Sorting** tab is always shown. Until the deck has 4 cards with at least 2 categories, it says how to add categories. This makes the feature easy to find.
- The games **don't record progress**, because none of the existing games do yet. They show the score at the end, as the current games do. Recording game results is still to do, for all the games at once.
- Memory Flip uses up to 6 pairs per round, and Hangman up to 8 words. Hangman also accepts letters typed on the keyboard, and Enter moves to the next word.

Add these to `GAMES` in `DeckGames.js`, splitting each game into its own file under `components/games/` as that file grows:

| Game                     | How it works                                                                                                                                                                           | Minimum cards |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| **Memory Flip**          | A grid of face-down tiles, with each card's term and definition on separate tiles. Turn two over; if they match they stay open. Counts moves and time. Picture cards work here too.    | 3             |
| **Hangman / Word Guess** | Guess the term letter by letter, with the definition shown as the clue. Six wrong guesses allowed. Accents count as the plain letter. Only uses terms that are one or two words.       | 1             |
| **Sorting**              | Drag cards into category buckets, then check. This needs an optional `category` on each card, set from the deck editor. The game only appears when the deck has at least 2 categories. | 4             |

- Put the game logic (shuffling, checking answers, scoring) in `packages/shared` with unit tests, as the current games do.
- Every game must work with the keyboard only: arrow keys and Enter to pick, Space to flip.
- Game results go into progress tracking the same way the current games' results do.

---

## Phase 5: Match the Pairs polish ✅ Done

**Where it lives:** `MatchGame` in `apps/web/components/games/DeckGames.js`, and the "Match the pairs" block at the end of `apps/web/app/globals.css`. Tests are in `e2e/games.spec.js`, including one with reduced motion turned on.

**Where the build differs from the plan below:**

- The cream background is on the **game board**, not the whole page, because the game sits in a white panel.
- A matched pair **keeps its space** when it fades out, so the other tiles don't jump.
- With reduced motion, a matched pair doesn't fade out. It stays on screen, green and dimmed, so it's clear it's done.
- Only the game tabs changed to `#4F46E5`. The app's header was left as it is.
- With a theme, the board, the shadow, the selected tile and the active tab use the theme's colours.

A small visual update, which can be done any time:

- Cream page background `#FAF8F5` so the white cards stand out.
- Cards get a 1px border, a soft indigo-tinted shadow, and 18px text.
- A selected card grows slightly (1.05×) and gets an indigo border.
- A matched pair turns green, then fades out.
- Game tabs and nav use indigo `#4F46E5` for the active tab.
- Respect `prefers-reduced-motion`: no grow or fade animation for people who turn motion off.
- When Phase 3 is done, these colours come from the theme variables instead of being fixed.

---

## Suggested order

| #   | Work                                                                       | Size | Depends on                        | Status              |
| --- | -------------------------------------------------------------------------- | ---- | --------------------------------- | ------------------- |
| 1   | Match the Pairs polish (Phase 5)                                           | S    | –                                 | ✅ Done             |
| 2   | Template format, starter templates, gallery page                           | M    | –                                 | ✅ Done             |
| 3   | Preview, "See how it's made", Duplicate & Edit                             | M    | 2                                 | ✅ Done             |
| 4   | `ImagePicker`, Storage bucket and migration, guest image storage           | M    | –                                 | ✅ Done             |
| 5   | Images in quiz questions and options                                       | M    | 4                                 | ✅ Done             |
| 6   | Images on flashcards                                                       | S    | 4                                 | ✅ Done             |
| 7   | Theme object, presets, `ThemeScope`                                        | M    | –                                 | ✅ Done             |
| 8   | Customize panel (quiz and deck)                                            | M    | 7 (and 4 for background pictures) | ✅ Done             |
| 9   | Memory Flip, Hangman                                                       | M    | –                                 | ✅ Done             |
| 10  | Card categories and the Sorting game                                       | M    | –                                 | ✅ Done             |
| 11  | Add pictures and themes to the templates so they show off the new features | S    | 3, 5, 8                           | ✅ Done (see below) |

S = a day or less, M = a few days.

### Row 11: pictures and looks in the templates ✅ Done

- **Looks:** every quiz and deck template has one.

  | Template        | Look                                                       |
  | --------------- | ---------------------------------------------------------- |
  | Spanish verbs   | Chalkboard                                                 |
  | Fractions Check | Pastel                                                     |
  | Times Tables    | Dark                                                       |
  | History dates   | Paper                                                      |
  | World Capitals  | Custom: sky-to-green gradient, blue accent                 |
  | Biology 101     | Custom: rounded font, green accent, pale green card fronts |

  The gallery preview shows the look, and so does "See how it's made", in a new "The look" section. A copy keeps the look, and the owner can change it with Customize.

- **Pictures:**
  - Fractions Check has two new questions: one with a picture on the question, and one whose options are pictures with no text.
  - Every Times Tables card has a picture of rows of dots on its front.
  - Copies keep the pictures, and the preview, "See how it's made", the study screen and the games all show them.
- **Where the pictures come from:** `scripts/make-template-pictures.mjs` draws them and writes `apps/web/lib/gallery/pictures.js`. Run it again after changing a picture. They're small PNG data URLs (about 21 KB for all 15), so they need no outside site and a copy works like a picture a guest added. They have see-through backgrounds, so they suit any look.
- **Tests:** `gallery.test.js` checks that every look is valid and readable, and that every picture is valid, has a description and fits the size limits. `e2e/templates.spec.js` checks that the previews and the copies keep the look and the pictures.

## Open questions

1. **Templates from users:** should teachers later be able to publish their own decks to the gallery? If so, the gallery will need a database table and a review step. The static JSON in this plan does not support that.
2. **Image limits:** is 5 MB per image and roughly 1 GB per account reasonable for the free plan?
3. **Images during live quizzes:** if a host changes a picture while a live quiz is running, should students see it change? (The simple choice is no: the quiz is frozen when it starts.)
4. **Fonts:** is a handwriting font for Chalkboard worth loading the extra file?
