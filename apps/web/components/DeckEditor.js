'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, FileUp, Gamepad2, GraduationCap, Palette, Share2, Trash2 } from 'lucide-react';
import { MAX_INLINE_TOTAL, categoriesOf, dueQueue, inlineImageSize } from '@chalkline/shared';
import { useDeck } from '@/lib/useDeck';
import { useMyDecks } from '@/lib/localStore';
import { useProgress } from '@/lib/progress';
import { useNow } from '@/lib/useNow';
import { useSavedRoom } from '@/lib/useSavedRoom';
import { updateRoom } from '@/lib/rooms';
import { takeSeed, templateCards } from '@/lib/templateSeed';
import { SLOW_MESSAGE, useSlow } from '@/lib/useSlow';
import { useBusy } from './Loader';
import PrivateNotice from './PrivateNotice';
import ImagePicker from './ImagePicker';
import ThemePanel from './theme/ThemePanel';
import ImportCards from './ImportCards';
import HelpButton from './HelpButton';
import LoadMore from './LoadMore';
import { useFirstTour } from '@/lib/tour';

/** Cards drawn at a time in a big deck. */
const CARDS_PAGE = 50;

function CardRow({ card, index, onChange, onDelete, readOnly, inlineLeft }) {
  const side = (key, label) => (
    <ImagePicker
      compact
      image={card[key]}
      // No picture is a missing field, never null.
      onChange={(image) => onChange({ [key]: image || undefined })}
      label={`picture for card ${index + 1} ${label}`}
      inlineLeft={inlineLeft}
      disabled={readOnly}
      testId={`card-${index}-${label}-image`}
    />
  );
  return (
    <li
      className="group grid gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:grid-cols-[2rem_1fr_1fr_auto]"
      data-testid="card-row"
    >
      <span className="pt-2 font-mono text-xs text-stone-400">{index + 1}</span>
      <div className="grid content-start gap-2">
        <textarea
          value={card.front}
          onChange={(e) => onChange({ front: e.target.value })}
          readOnly={readOnly}
          rows={2}
          placeholder={card.frontImage ? 'Text (optional)' : undefined}
          aria-label={`Card ${index + 1} front`}
          className="resize-none rounded-lg border border-transparent px-2 py-1.5 font-medium text-stone-900 outline-none hover:border-stone-200 focus:border-indigo-400"
        />
        <div className="max-w-56 px-2">{side('frontImage', 'front')}</div>
      </div>
      <div className="grid content-start gap-2">
        <textarea
          value={card.back}
          onChange={(e) => onChange({ back: e.target.value })}
          readOnly={readOnly}
          rows={2}
          placeholder={card.backImage ? 'Text (optional)' : undefined}
          aria-label={`Card ${index + 1} back`}
          className="resize-none rounded-lg border border-transparent px-2 py-1.5 text-stone-700 outline-none hover:border-stone-200 focus:border-indigo-400"
        />
        <div className="max-w-56 px-2">{side('backImage', 'back')}</div>
      </div>
      {/* Grid row 2, under the two sides. */}
      <input
        value={card.category || ''}
        onChange={(e) => onChange({ category: e.target.value.slice(0, 60) })}
        readOnly={readOnly}
        list="deck-categories"
        placeholder={readOnly ? '' : 'Category (for the Sorting game)'}
        aria-label={`Card ${index + 1} category`}
        className="w-full rounded-lg border border-transparent px-2 py-1 text-sm text-stone-600 outline-none placeholder:text-stone-400 hover:border-stone-200 focus:border-indigo-400 sm:col-span-2 sm:col-start-2"
      />
      {!readOnly && (
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete card ${index + 1}`}
          className="grid h-9 w-9 place-items-center self-start rounded-lg text-stone-400 opacity-0 hover:bg-red-50 hover:text-red-600 focus:opacity-100 group-hover:opacity-100"
        >
          <Trash2 size={16} />
        </button>
      )}
    </li>
  );
}

/**
 * Edit a deck's title and cards. Everyone with the link sees edits live. The owner can
 * choose whether people with the link may change the deck or only view and study it.
 */
export default function DeckEditor({ deckId }) {
  const {
    denied,
    invalid,
    readOnly,
    ready,
    title,
    cards,
    setTitle,
    addCard,
    addCards,
    updateCard,
    deleteCard,
    fillFromTemplate,
    theme,
    setTheme,
  } = useDeck(deckId);
  const { room, isOwner, refresh } = useSavedRoom('deck', deckId);
  const slow = useSlow(!ready && !denied && !invalid);
  useBusy(!ready && !denied && !invalid);
  const [progress] = useProgress(deckId);
  const { remember } = useMyDecks();
  const now = useNow();
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [newFrontImage, setNewFrontImage] = useState(null);
  const [newBackImage, setNewBackImage] = useState(null);
  // Kept after adding a card, so a run of cards in one category is quick to type.
  const [newCategory, setNewCategory] = useState('');
  const [copied, setCopied] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [importing, setImporting] = useState(false);
  // Big decks draw 50 cards at a time (issue #9).
  const [cardsShown, setCardsShown] = useState(CARDS_PAGE);
  const [imported, setImported] = useState(null); // how many cards the last import added
  const frontRef = useRef(null);

  // A copy of a template starts empty: fill it once it has synced (see lib/templateSeed.js).
  useEffect(() => {
    if (!ready || readOnly || cards.length) return;
    const template = takeSeed(deckId, 'deck');
    if (template) fillFromTemplate(template, templateCards(template));
  }, [ready, readOnly, cards.length, deckId, fillFromTemplate]);

  // Keep this deck in "My decks", with its latest title.
  useEffect(() => {
    if (ready) remember(deckId, title);
  }, [ready, deckId, title, remember]);

  // Copy the title to the account's deck list (only the owner's copy changes).
  useEffect(() => {
    if (!ready || !isOwner) return;
    const t = setTimeout(() => updateRoom(deckId, { title }), 800);
    return () => clearTimeout(t);
  }, [ready, isOwner, deckId, title]);

  const setLinkAccess = async (linkAccess) => {
    await updateRoom(deckId, { link_access: linkAccess });
    refresh();
  };

  const due = progress && now ? dueQueue(cards, progress, now).length : 0;

  // Each side needs text, a picture, or both.
  const sideReady = (text, image) => Boolean(text.trim() || image);
  const canAdd = sideReady(front, newFrontImage) && sideReady(back, newBackImage);
  // Pictures kept inside the deck share one total (see packages/shared/src/images.js).
  const inlineLeft =
    MAX_INLINE_TOTAL -
    inlineImageSize(cards) -
    inlineImageSize([newFrontImage, newBackImage]) -
    inlineImageSize(theme);

  const submit = (e) => {
    e.preventDefault();
    if (!canAdd) return;
    addCard(front.trim(), back.trim(), {
      frontImage: newFrontImage,
      backImage: newBackImage,
      category: newCategory,
    });
    setFront('');
    setBack('');
    setNewFrontImage(null);
    setNewBackImage(null);
    frontRef.current?.focus();
  };

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
    } catch {
      window.prompt('Copy this link to share the deck', window.location.href);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  // The first time someone opens a new, empty deck they can edit.
  useFirstTour('deck', ready && !readOnly && cards.length === 0);

  if (invalid) return <PrivateNotice what="deck" reason="invalid" />;
  if (denied) return <PrivateNotice what="deck" />;
  const canEdit = ready && !readOnly;

  return (
    <main className="mx-auto w-full max-w-4xl px-4 pb-20 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Untitled deck"
          aria-label="Deck title"
          data-testid="deck-title"
          disabled={!canEdit}
          className="w-full min-w-0 rounded-xl border border-transparent bg-transparent px-2 py-1 text-3xl font-semibold tracking-tight text-stone-900 outline-none placeholder:text-stone-300 hover:border-stone-200 focus:border-indigo-400 sm:w-auto sm:flex-1"
        />
        {/* On phones the buttons sit under the title and wrap, each on one line. */}
        <div className="flex flex-wrap items-center gap-2 whitespace-nowrap">
          {canEdit && (
            <button
              type="button"
              onClick={() => setImporting(true)}
              data-testid="import-cards"
              className="flex h-10 items-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 text-sm font-medium text-stone-700 shadow-sm hover:bg-stone-50"
            >
              <FileUp size={17} /> Import
            </button>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={() => setCustomizing(true)}
              data-testid="customize"
              className="flex h-10 items-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 text-sm font-medium text-stone-700 shadow-sm hover:bg-stone-50"
            >
              <Palette size={17} /> Customize
            </button>
          )}
          <button
            type="button"
            onClick={share}
            className="flex h-10 items-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 text-sm font-medium text-stone-700 shadow-sm hover:bg-stone-50"
          >
            {copied ? <Check size={17} /> : <Share2 size={17} />}
            {copied ? 'Link copied' : 'Share'}
          </button>
          <Link
            href={`/d/${deckId}/games`}
            data-testid="games"
            className={`flex h-10 items-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 text-sm font-medium text-stone-700 shadow-sm hover:bg-stone-50 ${
              cards.length === 0 ? 'pointer-events-none opacity-40' : ''
            }`}
          >
            <Gamepad2 size={17} /> Games
          </Link>
          <Link
            href={`/d/${deckId}/study`}
            aria-disabled={cards.length === 0}
            data-testid="study"
            className={`flex h-10 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-[0_4px_14px_-4px_rgba(79,70,229,0.6)] hover:bg-indigo-500 ${
              cards.length === 0 ? 'pointer-events-none opacity-40' : ''
            }`}
          >
            <GraduationCap size={17} /> Study
            {due > 0 && (
              <span className="rounded-full bg-white/20 px-1.5 text-xs" title={`${due} due`}>
                {due}
                <span className="hidden sm:inline"> due</span>
              </span>
            )}
          </Link>
        </div>
      </div>
      <p className="px-2 text-sm text-stone-500" data-testid="card-count">
        {ready
          ? `${cards.length} ${cards.length === 1 ? 'card' : 'cards'}`
          : slow
            ? SLOW_MESSAGE
            : 'Connecting…'}
        {imported > 0 && (
          <span className="ml-2 text-emerald-700" role="status" data-testid="imported-note">
            Added {imported} {imported === 1 ? 'card' : 'cards'} from the import.
          </span>
        )}
        {readOnly && (
          <span
            className="ml-2 rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-600"
            data-testid="view-only"
          >
            View only: you can study this deck, but not change it
          </span>
        )}
      </p>
      {isOwner && room && (
        <label className="mt-2 flex items-center gap-2 px-2 text-sm text-stone-600">
          People with the link can
          <select
            value={room.link_access || 'edit'}
            onChange={(e) => setLinkAccess(e.target.value)}
            data-testid="link-access"
            className="rounded-lg border border-stone-200 bg-white px-2 py-1"
          >
            <option value="edit">edit the cards</option>
            <option value="view">only view and study</option>
          </select>
        </label>
      )}

      {!readOnly && (
        <form
          onSubmit={submit}
          data-tour="deck-add"
          className="mt-6 grid gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 sm:grid-cols-[1fr_1fr_auto]"
        >
          <div className="grid content-start gap-2">
            <textarea
              ref={frontRef}
              value={front}
              onChange={(e) => setFront(e.target.value)}
              placeholder={newFrontImage ? 'Front text (optional)' : 'Front, e.g. Photosynthesis'}
              aria-label="New card front"
              data-testid="new-front"
              rows={2}
              className="resize-none rounded-xl border border-stone-200 bg-white px-3 py-2 outline-none focus:border-indigo-400"
            />
            <div className="max-w-56">
              <ImagePicker
                compact
                image={newFrontImage}
                onChange={setNewFrontImage}
                label="picture for the new card's front"
                inlineLeft={inlineLeft}
                disabled={!canEdit}
                testId="new-front-image"
              />
            </div>
          </div>
          <div className="grid content-start gap-2">
            <textarea
              value={back}
              onChange={(e) => setBack(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) submit(e);
              }}
              placeholder={
                newBackImage
                  ? 'Back text (optional)'
                  : 'Back, e.g. How plants turn sunlight into food'
              }
              aria-label="New card back"
              data-testid="new-back"
              rows={2}
              className="resize-none rounded-xl border border-stone-200 bg-white px-3 py-2 outline-none focus:border-indigo-400"
            />
            <div className="max-w-56">
              <ImagePicker
                compact
                image={newBackImage}
                onChange={setNewBackImage}
                label="picture for the new card's back"
                inlineLeft={inlineLeft}
                disabled={!canEdit}
                testId="new-back-image"
              />
            </div>
          </div>
          <input
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value.slice(0, 60))}
            list="deck-categories"
            placeholder="Category, optional, e.g. Mammals (for the Sorting game)"
            aria-label="New card category"
            data-testid="new-category"
            className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-400 sm:col-span-2"
          />
          <button
            type="submit"
            disabled={!canEdit || !canAdd}
            data-testid="add-card"
            className="rounded-xl bg-stone-900 px-4 py-2 font-medium text-white disabled:opacity-30"
          >
            Add card
          </button>
        </form>
      )}

      <datalist id="deck-categories">
        {categoriesOf(cards).map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <ul className="mt-6 grid gap-3">
        {cards.slice(0, cardsShown).map((c, i) => (
          <CardRow
            key={c.id}
            card={c}
            index={i}
            onChange={(fields) => updateCard(c.id, fields)}
            readOnly={!canEdit}
            inlineLeft={inlineLeft}
            onDelete={() => {
              const name = c.front.trim() ? `"${c.front.slice(0, 40)}"` : 'a picture card';
              if (window.confirm(`Delete card ${i + 1} (${name})? This cannot be undone.`)) {
                deleteCard(c.id);
              }
            }}
          />
        ))}
      </ul>
      <LoadMore
        shown={Math.min(cardsShown, cards.length)}
        total={cards.length}
        more={cards.length > cardsShown}
        onClick={() => setCardsShown((n) => n + CARDS_PAGE)}
        testId="more-cards"
      />
      {importing && (
        <ImportCards
          onClose={() => setImporting(false)}
          onAdd={(list) => {
            setImported(addCards(list));
            setImporting(false);
          }}
        />
      )}
      {canEdit && <HelpButton tour="deck" />}
      {customizing && (
        <ThemePanel
          kind="deck"
          theme={theme}
          onChange={setTheme}
          onClose={() => setCustomizing(false)}
          inlineLeft={inlineLeft}
        />
      )}
    </main>
  );
}
