'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { History, Image as ImageIcon, Library, Palette, Pencil, Plus } from 'lucide-react';
import { Button, Dialog } from '@taleshelf/ui';
import { SHELF_PLACES, type PublicProfile, type ShelfBoard } from '@taleshelf/contracts';
import { useI18n } from '../../i18n';
import { ProfileShell } from '../profile/profile';
import { EmptyState, ErrorState } from '../shared/feedback/states';
import { ShelfEditor } from './shelf-editor';
import { ShelfHistoryDialog, useShelfHistory } from './shelf-history';
import { ShelfObject, coverStyle, shelfTitle, useShelf } from './shelf-parts';
import { ShelfShare } from './shelf-share';
import { ShelfStage, placeId } from './shelf-stage';
import { ShelfStylePicker } from './shelf-style';

function Board({
  board,
  isSelf,
  taken,
  onTake,
  onEdit,
}: {
  board: ShelfBoard;
  isSelf: boolean;
  /** The place whose title is in hand: it leaves a gap. */
  taken: string | null;
  onTake: (id: string) => void;
  /** Opens the editor, at one place if given. */
  onEdit: (place?: number) => void;
}) {
  const { t, tp } = useI18n();
  const name = t(`shelf.board.${board.kind}`);
  // The owner sees every place where it is; for visitors the titles stand together.
  const places = isSelf
    ? Array.from({ length: SHELF_PLACES }, (_, n) => board.items.find(({ place }) => place === n))
    : board.items;
  return (
    <section className="shelf-board" aria-label={t('shelf.region', { board: name })}>
      <header>
        <h2>{name}</h2>
        {isSelf && (
          <Button
            type="button"
            size="sm"
            variant={board.items.length ? 'ghost' : 'secondary'}
            aria-label={t('shelf.editBoard', { board: name })}
            onClick={() => onEdit()}
          >
            {board.items.length ? <Pencil size={14} /> : <Plus size={15} />}
            {t(board.items.length ? 'shelf.edit' : 'shelf.start')}
          </Button>
        )}
        {board.restricted.length > 0 && (
          <p className="field-hint">
            {tp('shelf.restricted', board.restricted.length, {
              titles: board.restricted.join(', '),
            })}
          </p>
        )}
      </header>
      <ul className="shelf-plank">
        {places.map((item, place) => {
          if (!item)
            return (
              <li key={'free-' + place} className="shelf-spot is-free">
                <button
                  type="button"
                  className="shelf-place"
                  aria-label={t('shelf.place', { place: place + 1 })}
                  onClick={() => onEdit(place)}
                >
                  <span className="shelf-gap">
                    <Plus size={20} aria-hidden="true" />
                  </span>
                </button>
                <span className="shelf-label" aria-hidden="true">
                  <strong>{t('shelf.free')}</strong>
                </span>
              </li>
            );
          const title = shelfTitle(item.title);
          return (
            <li
              key={item.id}
              className={'shelf-spot' + (taken === item.id ? ' is-taken' : '')}
              style={coverStyle(item.title)}
            >
              <button
                type="button"
                id={placeId(item.id)}
                className={'shelf-place' + (item.note ? ' has-note' : '')}
                aria-label={t(item.note ? 'shelf.takeNote' : 'shelf.take', { title: title.name })}
                onClick={() => onTake(item.id)}
              >
                <ShelfObject kind={board.kind} title={item.title} />
              </button>
              <Link className="shelf-label" href={title.href}>
                <strong>{title.name}</strong>
                {title.sub && <small>{title.sub}</small>}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ShelfTab({ profile }: { profile: PublicProfile }) {
  const { t } = useI18n();
  const { isSelf, username } = profile;
  const shelf = useShelf(username);
  // A link to one title, for example from the overview, takes it off the shelf right away.
  const params = useSearchParams();
  const [taken, setTaken] = useState(params.get('item'));
  const [editing, setEditing] = useState<{ board: ShelfBoard; select?: number } | null>(null);
  const [styling, setStyling] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [looking, setLooking] = useState(false);
  const history = useShelfHistory(isSelf);
  const putBack = () => {
    setTaken(null);
    // Reloading must not take the linked title out again.
    if (params.has('item')) window.history.replaceState(null, '', window.location.pathname);
  };
  if (shelf.error) return <ErrorState error={shelf.error} onRetry={() => void shelf.refetch()} />;
  if (!shelf.data) return <div className="skeleton skeleton-block" aria-busy="true" />;
  const { boards, audience } = shelf.data;
  const board = boards.find(({ items }) => items.some(({ id }) => id === taken));
  if (!boards.length)
    return (
      <EmptyState icon={Library} title={t('shelf.empty')}>
        <p>{t('shelf.emptyText', { name: profile.displayName })}</p>
      </EmptyState>
    );
  return (
    <div className="shelf">
      <div className="shelf-intro">
        <p>
          <strong>{t('shelf.lead')}</strong> {t('shelf.leadHint')}
          {boards.some(({ items }) => items.some(({ note }) => note)) && ' ' + t('shelf.leadNote')}
        </p>
        {isSelf && (
          <div className="button-row">
            {!!history.data?.items.length && (
              <Button type="button" size="sm" variant="ghost" onClick={() => setLooking(true)}>
                <History size={15} aria-hidden="true" /> {t('shelf.history')}
              </Button>
            )}
            {boards.some(({ items }) => items.length) && (
              <Button type="button" size="sm" variant="secondary" onClick={() => setSharing(true)}>
                <ImageIcon size={15} aria-hidden="true" /> {t('shelf.image')}
              </Button>
            )}
            <Button type="button" size="sm" variant="secondary" onClick={() => setStyling(true)}>
              <Palette size={15} aria-hidden="true" /> {t('shelf.design')}
            </Button>
          </div>
        )}
        {audience && audience !== 'PUBLIC' && (
          <p className="field-hint">
            {t(`shelf.audience.${audience}`)}{' '}
            <Link href="/settings?section=privacy" className="text-link">
              {t('shelf.audienceChange')}
            </Link>
          </p>
        )}
      </div>
      <div className="shelf-boards" data-style={profile.shelfStyle}>
        {boards.map((item) => (
          <Board
            key={item.kind}
            board={item}
            isSelf={isSelf}
            taken={board ? taken : null}
            onTake={setTaken}
            onEdit={(select) => setEditing({ board: item, select })}
          />
        ))}
      </div>
      <Dialog
        open={styling}
        onOpenChange={setStyling}
        title={t('shelf.designTitle')}
        description={t('shelf.designText')}
        size="lg"
        closeLabel={t('common.close')}
      >
        <ShelfStylePicker current={profile.shelfStyle} label={t('shelf.designTitle')} />
      </Dialog>
      {sharing && (
        <ShelfShare profile={profile} boards={boards} onClose={() => setSharing(false)} />
      )}
      {looking && history.data && (
        <ShelfHistoryDialog history={history.data} onClose={() => setLooking(false)} />
      )}
      {board && taken && (
        <ShelfStage
          board={board}
          id={taken}
          isSelf={isSelf}
          onChange={setTaken}
          onClose={putBack}
          onEdit={(id) => {
            putBack();
            setEditing({ board, select: board.items.find((item) => item.id === id)?.place });
          }}
        />
      )}
      {editing && (
        <ShelfEditor
          board={editing.board}
          select={editing.select}
          username={username}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
export function ProfileShelfPage({ username }: { username: string }) {
  return (
    <ProfileShell username={username} tab="shelf">
      {(profile) => <ShelfTab profile={profile} />}
    </ProfileShell>
  );
}
