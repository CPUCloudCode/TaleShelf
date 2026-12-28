'use client';
import Link from 'next/link';
import { useId, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Flag, NotebookText, PenLine } from 'lucide-react';
import {
  episodeCode,
  type SeasonRecapDetail,
  type SeasonRecapItem,
  type SeasonRecapProposal,
  type SeasonRecapsForTitle,
} from '@taleshelf/contracts';
import { api } from '@taleshelf/ui/api';
import { useI18n } from '../../i18n';
import { UserLink } from '../community/forum-shared';
import { RouteStatus } from '../routes/route-view';
import { useSession } from '../shell/providers';
import { ReportDialog } from '../support/report-dialog';

export const recapHref = (id: string) => '/recaps/' + id;
export const newRecapHref = (mediaId: string, season: number) =>
  '/recaps/new?title=' + mediaId + '&season=' + season;
export const recapUntil = ({ season, episode }: Pick<SeasonRecapItem, 'season' | 'episode'>) =>
  episodeCode({ season, episode });

/** Recaps of a series; `watched` is part of the key, because progress decides what is readable. */
export function useTitleRecaps(mediaId: string, watched?: number) {
  const { session } = useSession();
  const { locale } = useI18n();
  return useQuery({
    queryKey: ['season-recap', 'title', mediaId, session.user?.id, locale, watched ?? null],
    enabled: !!session.user && !!mediaId,
    staleTime: 60_000,
    queryFn: () => api<SeasonRecapsForTitle>('/season-recaps/title/' + mediaId),
  });
}
export function useRecap(id: string | null, reveal = false) {
  const { session, loading } = useSession();
  const { locale } = useI18n();
  return useQuery({
    queryKey: ['season-recap', 'detail', id, session.user?.id, locale, reveal],
    enabled: !loading && !!session.user && !!id,
    queryFn: () =>
      api<SeasonRecapDetail>(
        '/season-recaps/' + encodeURIComponent(id!) + (reveal ? '?reveal=1' : ''),
      ),
  });
}
export function useRecapActions(id: string) {
  const { session } = useSession();
  const client = useQueryClient();
  return async (path: string, method: string, body?: unknown) => {
    await api(
      '/season-recaps/' + id + path,
      { method, ...(body ? { body: JSON.stringify(body) } : {}) },
      session.csrfToken,
    );
    await client.invalidateQueries({ queryKey: ['season-recap'] });
  };
}

/** The text itself with its author, how far it reaches and, if it is another one, its language. */
export function RecapText({
  recap,
  bare = false,
}: {
  recap: SeasonRecapItem;
  /** Only the text, for the page that names author and limit in its head. */
  bare?: boolean;
}) {
  const { t, f, locale } = useI18n();
  const { session } = useSession();
  const [reporting, setReporting] = useState(false);
  const own = !!recap.author && recap.author.username === session.user?.username;
  if (recap.text === null) return null;
  const text = <p lang={recap.language}>{recap.text}</p>;
  if (bare) return <div className="recap-text">{text}</div>;
  return (
    <div className="recap-text">
      {text}
      <div className="recap-meta">
        <UserLink user={recap.author} />
        <span>{t('recap.until', { code: recapUntil(recap) })}</span>
        {recap.language !== locale && <span>{f.language(recap.language) ?? recap.language}</span>}
        <span className="recap-actions">
          <Link href={recapHref(recap.id)} className="text-link">
            {t('recap.open')}
          </Link>
          {!own && (
            <button type="button" className="text-button" onClick={() => setReporting(true)}>
              <Flag size={13} aria-hidden="true" /> {t('recap.report')}
            </button>
          )}
        </span>
      </div>
      {!own && (
        <ReportDialog
          open={reporting}
          onOpenChange={setReporting}
          target="content"
          maxLength={1000}
          send={(reason) =>
            api(
              '/season-recaps/' + recap.id + '/reports',
              { method: 'POST', body: JSON.stringify({ reason }) },
              session.csrfToken,
            )
          }
        />
      )}
    </div>
  );
}
function RecapDisclosure({
  recap,
  label,
  initial = false,
}: {
  recap: SeasonRecapItem;
  label: string;
  initial?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(initial);
  return (
    <div className={'recap-disclosure' + (open ? ' is-open' : '')}>
      <button
        type="button"
        className="recap-toggle"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        <ChevronDown size={15} aria-hidden="true" />
        {label}
      </button>
      {open && (
        <div id={id}>
          <RecapText recap={recap} />
        </div>
      )}
    </div>
  );
}

const SHOWN = 3;
/** "Where was I?": what happened in the seasons seen so far, the latest first and already open. */
export function ComebackRecaps({ mediaId, watched }: { mediaId: string; watched: number }) {
  const { t, tp } = useI18n();
  const [all, setAll] = useState(false);
  const recaps = (useTitleRecaps(mediaId, watched).data?.seasons ?? [])
    .flatMap(({ recap }) => (recap?.text ? [recap] : []))
    .reverse();
  if (!recaps.length) return null;
  return (
    <section className="comeback-recaps" aria-labelledby="comeback-recaps-title">
      <h3 id="comeback-recaps-title">{t('recap.comebackTitle')}</h3>
      <p className="caption">{t('recap.comebackHint')}</p>
      {recaps.slice(0, all ? undefined : SHOWN).map((recap, index) => (
        <RecapDisclosure
          key={recap.id}
          recap={recap}
          label={t('season.label', { number: recap.season })}
          initial={index === 0}
        />
      ))}
      {!all && recaps.length > SHOWN && (
        <button type="button" className="text-button" onClick={() => setAll(true)}>
          {tp('recap.earlier', recaps.length - SHOWN)}
        </button>
      )}
    </section>
  );
}

/** Below the head of a season: its recap, what is needed to read it, or the way to write one. */
export function SeasonRecapNote({
  mediaId,
  season,
  watched,
  finished,
}: {
  mediaId: string;
  season: number;
  watched: number;
  /** Every aired episode is seen: a good moment to write a recap. */
  finished: boolean;
}) {
  const { t } = useI18n();
  const entry = useTitleRecaps(mediaId, watched).data?.seasons.find(
    (item) => item.season === season,
  );
  if (!entry) return null;
  const { recap, mine, reached } = entry;
  if (recap?.text)
    return <RecapDisclosure key={recap.id} recap={recap} label={t('recap.season')} />;
  if (recap)
    return (
      <p className="recap-note">
        <NotebookText size={15} aria-hidden="true" />
        <span>{t('recap.locked', { code: recapUntil(recap) })}</span>
      </p>
    );
  if (mine[0])
    return (
      <p className="recap-note">
        <NotebookText size={15} aria-hidden="true" />
        <span>{t(mine[0].status === 'PENDING' ? 'recap.minePending' : 'recap.mineChanges')}</span>
        <Link href={recapHref(mine[0].id)} className="text-link">
          {t('recap.toProposal')}
        </Link>
      </p>
    );
  if (!finished || reached === null) return null;
  return (
    <p className="recap-note">
      <PenLine size={15} aria-hidden="true" />
      <span>{t('recap.missing')}</span>
      <Link href={newRecapHref(mediaId, season)} className="text-link">
        {t('recap.write')}
      </Link>
    </p>
  );
}

/** Own proposals and the review queue share one row. The text is not part of either. */
export function RecapProposals({
  items,
  queue = false,
}: {
  items: SeasonRecapProposal[];
  queue?: boolean;
}) {
  const { t, tp, f } = useI18n();
  return (
    <ul className="route-proposals">
      {items.map((item) => (
        <li key={item.id}>
          <Link href={recapHref(item.id)} className="route-proposal">
            <span className="route-proposal-main">
              <strong>
                {item.media.title} · {t('season.label', { number: item.season })}
              </strong>
              <span className="route-card-meta">
                {[
                  f.language(item.language),
                  t('recap.until', { code: recapUntil(item) }),
                  item.change ? t('routes.isChange') : null,
                  queue
                    ? t('routes.by', { name: item.author?.displayName ?? t('forum.anonymous') })
                    : null,
                  f.relative(item.submittedAt),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
              {!queue && item.decisionReason && (
                <span className="route-proposal-reason">{item.decisionReason}</span>
              )}
            </span>
            {queue ? (
              <span className="route-card-meta">
                {tp('routes.approvals', item.approvals.admins + item.approvals.moderators)}
              </span>
            ) : (
              <RouteStatus status={item.status} />
            )}
            <ChevronRight className="route-card-arrow" size={17} aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
