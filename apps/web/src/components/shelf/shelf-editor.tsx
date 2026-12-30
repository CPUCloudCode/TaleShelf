'use client';
import { useId, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Plus, Search, Trash2 } from 'lucide-react';
import { Button, Dialog } from '@taleshelf/ui';
import { api } from '@taleshelf/ui/api';
import {
  SHELF_NOTE_MAX,
  SHELF_PLACES,
  type BookLibraryEntry,
  type BookSearchResult,
  type Discovery,
  type LibraryPage,
  type PublishedListTitle,
  type ShelfBoard,
  type ShelfBoardKind,
} from '@taleshelf/contracts';
import { useI18n } from '../../i18n';
import { useDebounced } from '../catalog/search/search-palette';
import { useRun } from '../circles/circle-search';
import { TitleCover, titleName } from '../lists/list-parts';
import { ErrorState } from '../shared/feedback/states';
import { useDiscard, useLeaveGuard } from '../shared/forms/form-exit';
import { useSession } from '../shell/providers';

interface Draft {
  /** Taleshelf id of the title or book. */
  id: string;
  title: PublishedListTitle;
  note: string;
  spoiler: boolean;
  noteHidden: boolean;
}
const titleId = (title: PublishedListTitle) =>
  title.kind === 'media' ? title.media.id : title.book.id;
const mediaTitle = (media: LibraryPage['items'][number]['media']): PublishedListTitle => ({
  kind: 'media',
  media: {
    id: media.id,
    type: media.type,
    title: media.title,
    posterPath: media.posterPath,
    releaseDate: media.releaseDate,
  },
});
const payload = (slots: (Draft | null)[]) =>
  JSON.stringify({
    items: slots.flatMap((item, place) =>
      item ? [{ id: item.id, place, note: item.note.trim(), spoiler: item.spoiler }] : [],
    ),
  });
/** The next empty place to the right of `from`, then from the left; -1 when the board is full. */
function nextFree(slots: readonly unknown[], from = 0) {
  const right = slots.findIndex((slot, place) => place >= from && !slot);
  return right >= 0 ? right : slots.findIndex((slot) => !slot);
}

/** The own favourites of one kind in their order, as suggestions. */
async function favorites(username: string, kind: ShelfBoardKind): Promise<PublishedListTitle[]> {
  const base = (books: boolean) => (books ? '/books' : '') + '/users/' + username + '/library?';
  const page = { page: '1', pageSize: '60', sort: 'favorite' };
  if (kind === 'BOOK') {
    const { items } = await api<{ items: BookLibraryEntry[] }>(
      base(true) + new URLSearchParams({ ...page, favorite: '1' }),
    );
    return items.map(({ book, edition }) => ({
      kind: 'book',
      book: {
        id: book.id,
        title: edition?.title || book.title,
        authors: book.authors,
        coverUrl: edition?.coverUrl ?? book.coverUrl,
        year: book.firstPublishedYear,
      },
    }));
  }
  const { items } = await api<LibraryPage>(
    base(false) + new URLSearchParams({ ...page, favorite: 'true', type: kind }),
  );
  return items.map(({ media }) => mediaTitle(media));
}
async function search(
  kind: ShelfBoardKind,
  q: string,
  language: string,
): Promise<PublishedListTitle[]> {
  if (kind !== 'BOOK') {
    const { items } = await api<Discovery>('/catalog?' + new URLSearchParams({ type: kind, q }));
    return items.map(mediaTitle);
  }
  const { items } = await api<BookSearchResult>(
    '/books/search?' + new URLSearchParams({ q, source: 'local', language, page: '1' }),
  );
  return items.flatMap((item): PublishedListTitle[] =>
    item.bookId
      ? [
          {
            kind: 'book',
            book: {
              id: item.bookId,
              title: item.title,
              authors: item.authors,
              coverUrl: item.coverUrl,
              year: item.firstPublishedYear,
            },
          },
        ]
      : [],
  );
}

/** Favourites first, the whole catalogue as soon as something is typed. */
function Picker({
  kind,
  username,
  taken,
  onPick,
}: {
  kind: ShelfBoardKind;
  username: string;
  taken: ReadonlySet<string>;
  onPick: (title: PublishedListTitle) => void;
}) {
  const { t, locale } = useI18n();
  const [term, setTerm] = useState('');
  const q = useDebounced(term.trim(), 300);
  const searching = q.length >= 2;
  const query = useQuery({
    queryKey: ['shelf-picker', username, kind, locale, searching ? q : ''],
    staleTime: 60_000,
    queryFn: () => (searching ? search(kind, q, locale) : favorites(username, kind)),
  });
  return (
    <section className="shelf-picker">
      <label className="entity-search-input">
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          value={term}
          maxLength={100}
          onChange={(event) => setTerm(event.target.value)}
          placeholder={t(`shelf.search.${kind}`)}
          aria-label={t(`shelf.search.${kind}`)}
        />
      </label>
      {query.error ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <div className="skeleton shelf-picker-wait" aria-busy="true" />
      ) : (
        <>
          {query.data.length > 0 && (
            <h3>{t(searching ? 'shelf.results' : 'shelf.fromFavorites')}</h3>
          )}
          <ul className="shelf-picker-grid">
            {query.data.map((title) => {
              const id = titleId(title);
              const name = titleName(title);
              return (
                <li key={id}>
                  <button
                    type="button"
                    disabled={taken.has(id)}
                    title={name}
                    aria-label={
                      taken.has(id)
                        ? name + ', ' + t('shelf.onShelf')
                        : t('shelf.select', { title: name })
                    }
                    onClick={() => onPick(title)}
                  >
                    <TitleCover item={title} />
                  </button>
                </li>
              );
            })}
          </ul>
          {searching && !query.data.length && (
            <p className="field-hint" role="status">
              {t('shelf.noResults')}
            </p>
          )}
          {kind === 'BOOK' && <p className="field-hint">{t('shelf.bookHint')}</p>}
        </>
      )}
    </section>
  );
}

/**
 * Fills one board of five places. One place is always open: an empty one asks for a title, a taken
 * one shows its text. A title that leaves keeps its gap, and the next one goes exactly there.
 */
export function ShelfEditor({
  board,
  select,
  username,
  onClose,
}: {
  board: ShelfBoard;
  /** Place that is open at first; without one, the first that is free. */
  select?: number;
  username: string;
  onClose: () => void;
}) {
  const { t, tp } = useI18n();
  const { session } = useSession();
  const client = useQueryClient();
  const { busy, run } = useRun();
  const discard = useDiscard();
  const noteId = useId();
  const { kind } = board;
  const [start] = useState(() => {
    const places = Array.from({ length: SHELF_PLACES }, (): Draft | null => null);
    for (const { place, title, note, spoiler, noteHidden } of board.items)
      places[place] = { id: titleId(title), title, note, spoiler, noteHidden };
    return places;
  });
  const [slots, setSlots] = useState(start);
  const [open, setOpen] = useState(() => select ?? Math.max(0, nextFree(start)));
  /** The open title is about to be replaced by another one. */
  const [exchanging, setExchanging] = useState(false);
  const dirty = payload(slots) !== payload(start);
  useLeaveGuard(dirty);
  const current = slots[open] ?? null;
  const put = (item: Draft | null) =>
    setSlots(slots.map((slot, place) => (place === open ? item : slot)));
  const change = (patch: Partial<Draft>) => current && put({ ...current, ...patch });
  const show = (place: number) => {
    setOpen(place);
    setExchanging(false);
  };
  const pick = (title: PublishedListTitle) => {
    const next = slots.map((slot, place) =>
      place === open
        ? { id: titleId(title), title, note: '', spoiler: false, noteHidden: false }
        : slot,
    );
    setSlots(next);
    // On to the next gap; after an exchange or on a full board to the text of the new title.
    const gap = nextFree(next, open);
    show(current || gap < 0 ? open : gap);
  };
  const move = (to: number) => {
    const next = [...slots];
    [next[open], next[to]] = [next[to] ?? null, current];
    setSlots(next);
    setOpen(to);
  };
  const close = async () => {
    if (!dirty || (await discard())) onClose();
  };
  const save = async () => {
    const free = slots.filter((slot) => !slot).length;
    const saved = await run(
      async () => {
        await api('/me/shelf/' + kind, { method: 'PUT', body: payload(slots) }, session.csrfToken);
        await Promise.all([
          client.invalidateQueries({ queryKey: ['shelf'] }),
          client.invalidateQueries({ queryKey: ['shelf-history'] }),
        ]);
      },
      free ? tp('shelf.savedDraft', free) : t('shelf.savedFull'),
    );
    if (saved) onClose();
  };
  return (
    <Dialog
      open
      onOpenChange={(shown) => !shown && void close()}
      title={t(`shelf.edTitle.${kind}`)}
      description={t('shelf.edText')}
      size="lg"
      dismissible={!busy}
      closeLabel={t('common.close')}
    >
      <div className="shelf-editor">
        <ul className="shelf-slots">
          {slots.map((item, place) => (
            <li key={place}>
              <button
                type="button"
                className={item ? undefined : 'is-free'}
                title={item ? titleName(item.title) : undefined}
                aria-label={
                  item
                    ? t('shelf.select', { title: titleName(item.title) })
                    : t('shelf.place', { place: place + 1 })
                }
                aria-pressed={place === open}
                onClick={() => show(place)}
              >
                {item ? <TitleCover item={item.title} /> : <Plus size={20} aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
        {current && exchanging && (
          <div className="shelf-swap" role="status">
            <span className="shelf-swap-cover">
              <TitleCover item={current.title} />
            </span>
            <strong>{t('shelf.swapTitle', { title: titleName(current.title) })}</strong>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setExchanging(false)}
            >
              {t('shelf.swapCancel')}
            </Button>
          </div>
        )}
        {current && !exchanging ? (
          <section className="shelf-text">
            <div className="field">
              <label htmlFor={noteId}>{t('shelf.note', { title: titleName(current.title) })}</label>
              <textarea
                id={noteId}
                rows={4}
                maxLength={SHELF_NOTE_MAX}
                value={current.note}
                placeholder={t('shelf.notePlaceholder')}
                onChange={(event) => change({ note: event.target.value })}
              />
              <div className="shelf-text-foot">
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={current.spoiler}
                    onChange={(event) => change({ spoiler: event.target.checked })}
                  />
                  {t('shelf.noteSpoiler')}
                </label>
                <span className="field-hint">
                  {current.note.length} / {SHELF_NOTE_MAX}
                </span>
              </div>
              {current.noteHidden && <p className="field-hint">{t('shelf.hidden')}</p>}
            </div>
            <div className="shelf-text-tools">
              <button
                type="button"
                className="icon-button"
                disabled={open === 0}
                aria-label={t('shelf.moveLeft', { title: titleName(current.title) })}
                onClick={() => move(open - 1)}
              >
                <ArrowLeft size={17} />
              </button>
              <button
                type="button"
                className="icon-button"
                disabled={open === SHELF_PLACES - 1}
                aria-label={t('shelf.moveRight', { title: titleName(current.title) })}
                onClick={() => move(open + 1)}
              >
                <ArrowRight size={17} />
              </button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setExchanging(true)}
              >
                {t('shelf.exchange')}
              </Button>
              <Button type="button" size="sm" variant="danger" onClick={() => put(null)}>
                <Trash2 size={14} /> {t('shelf.remove')}
              </Button>
            </div>
          </section>
        ) : (
          <Picker
            kind={kind}
            username={username}
            taken={new Set(slots.flatMap((item) => item?.id ?? []))}
            onPick={pick}
          />
        )}
        <div className="button-row end shelf-editor-foot">
          <Button type="button" variant="ghost" disabled={busy} onClick={() => void close()}>
            {t('common.cancel')}
          </Button>
          <Button type="button" disabled={busy || !dirty} onClick={() => void save()}>
            {t(busy ? 'common.saving' : 'common.save')}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
