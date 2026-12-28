'use client';
import Link from 'next/link';
import {
  shelfBoards,
  type ProfileShelf,
  type PublicProfile,
  type PublishedListTitle,
  type ShelfBoardKind,
} from '@taleshelf/contracts';
import { useI18n } from '../../i18n';
import { TitleCover, titleHref, titleName } from '../lists/list-parts';
import { useSession } from '../shell/providers';
import { useShelf } from './shelf-parts';

const idOf = (title: PublishedListTitle) =>
  title.kind === 'media' ? title.media.id : title.book.id;
const titlesOn = (shelf: ProfileShelf, kind: ShelfBoardKind) =>
  shelf.boards.find((board) => board.kind === kind)?.items.map(({ title }) => title) ?? [];

/** Both shelves board by board; what stands on both is marked. */
export function compareShelves(mine: ProfileShelf, theirs: ProfileShelf) {
  return shelfBoards
    .map((kind) => {
      const [own, other] = [titlesOn(mine, kind), titlesOn(theirs, kind)];
      const ids = new Set(other.map(idOf));
      return {
        kind,
        mine: own,
        theirs: other,
        shared: new Set(own.map(idOf).filter((id) => ids.has(id))),
      };
    })
    .filter((board) => board.mine.length || board.theirs.length);
}

function Row({
  label,
  titles,
  shared,
}: {
  label: string;
  titles: PublishedListTitle[];
  shared: ReadonlySet<string>;
}) {
  const { t } = useI18n();
  return (
    <div className="shelf-vs-row">
      <h4>{label}</h4>
      {titles.length ? (
        <ul>
          {titles.map((title) => {
            const both = shared.has(idOf(title));
            const name = titleName(title);
            return (
              <li key={idOf(title)} className={both ? 'is-shared' : undefined}>
                <Link href={titleHref(title)} title={name}>
                  <TitleCover item={title} />
                  <span className="sr-only">
                    {both ? t('vs.shelfOnBoth', { title: name }) : name}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="caption">{t('vs.shelfNothing')}</p>
      )}
    </div>
  );
}

/** Part of the duel: two shelves next to each other. Stays away when the other one is empty. */
export function ShelfCompare({ profile }: { profile: PublicProfile }) {
  const { t, tp } = useI18n();
  const { session } = useSession();
  const enabled = !!session.user && profile.access.favorites;
  const mine = useShelf(session.user?.username ?? '', enabled);
  const theirs = useShelf(profile.username, enabled);
  if (!mine.data || !theirs.data?.boards.length) return null;
  const boards = compareShelves(mine.data, theirs.data);
  const count = boards.reduce((sum, { shared }) => sum + shared.size, 0);
  return (
    <section className="panel shelf-vs" aria-labelledby="shelf-vs-title">
      <div className="panel-head">
        <h2 id="shelf-vs-title">{t('vs.shelves')}</h2>
        <span className="muted small">
          {count ? tp('vs.shelfShared', count) : t('vs.shelfNone')}
        </span>
      </div>
      {boards.map((board) => (
        <section key={board.kind} aria-labelledby={'shelf-vs-' + board.kind}>
          <h3 id={'shelf-vs-' + board.kind}>{t(`shelf.board.${board.kind}`)}</h3>
          <div className="shelf-vs-pair">
            <Row label={t('vs.you')} titles={board.mine} shared={board.shared} />
            <Row label={profile.displayName} titles={board.theirs} shared={board.shared} />
          </div>
        </section>
      ))}
    </section>
  );
}
