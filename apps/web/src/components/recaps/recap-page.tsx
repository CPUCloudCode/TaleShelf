'use client';
import Link from 'next/link';
import { ArrowLeft, GitPullRequestArrow, Pencil, Undo2 } from 'lucide-react';
import { Button } from '@taleshelf/ui';
import type { SeasonRecapDetail } from '@taleshelf/contracts';
import { useI18n, type MessageKey } from '../../i18n';
import { mediaHref } from '../../lib/links';
import { useRun } from '../circles/circle-search';
import { UserLink } from '../community/forum-shared';
import { SpoilerGateNotice, useRevealed } from '../reviews/spoiler-gate';
import { ArchiveButton, ReviewForm, ReviewHistory } from '../routes/route-page';
import { RouteStatus } from '../routes/route-view';
import { useConfirm } from '../shared/feedback/confirm';
import { ErrorState, LoginPrompt } from '../shared/feedback/states';
import { useSession } from '../shell/providers';
import { recapHref, RecapText, recapUntil, useRecap, useRecapActions } from './recap-view';

/** Where a proposal stands, with the reason of the last decision. */
function StatusPanel({ detail }: { detail: SeasonRecapDetail }) {
  const { t, tp } = useI18n();
  const { status, approvals } = detail;
  if (status === 'APPROVED') return null;
  const given = approvals.admins + approvals.moderators;
  return (
    <div className="route-state-panel">
      <RouteStatus status={status} />
      <div>
        <p>
          {status === 'ARCHIVED'
            ? t('recap.archivedText')
            : t(('routes.statusText.' + status) as MessageKey)}
        </p>
        {status === 'PENDING' && given > 0 && (
          <p className="muted">{tp('routes.approvals', given)}</p>
        )}
        {detail.decisionReason && <q>{detail.decisionReason}</q>}
      </div>
    </div>
  );
}

export function RecapPage({ id }: { id: string }) {
  const { t, f } = useI18n();
  const { session, loading } = useSession();
  const confirm = useConfirm();
  const { busy, run } = useRun();
  const send = useRecapActions(id);
  const moderator = session.roles.some((role) => role === 'admin' || role === 'moderator');
  const [revealed, reveal] = useRevealed('recap:' + id);
  const query = useRecap(id, revealed && moderator);
  const detail = query.data;
  const back = (
    <Link href="/recaps" className="thread-back">
      <ArrowLeft size={15} aria-hidden="true" /> {t('recap.title')}
    </Link>
  );
  if (!detail)
    return (
      <div className="container page narrow">
        {!loading && !session.user ? (
          <LoginPrompt
            title={t('recap.title')}
            text={t('recap.loginText')}
            returnTo={recapHref(id)}
          />
        ) : (
          <>
            {back}
            {query.error ? (
              <ErrorState error={query.error} onRetry={() => void query.refetch()} />
            ) : (
              <div className="skeleton skeleton-block" />
            )}
          </>
        )}
      </div>
    );
  const { recap, media, current, status } = detail;
  const open = status === 'PENDING' || status === 'CHANGES_REQUESTED';
  // Decisions need the text, and the one it would replace.
  const readable = !recap.gate && !current?.gate;
  return (
    <div className="container page narrow route-page">
      {back}
      <header className="route-page-head">
        <h1>
          <Link href={mediaHref(media)}>{media.title}</Link> ·{' '}
          {t('season.label', { number: recap.season })}
        </h1>
        <p className="route-byline">
          <UserLink user={recap.author} />
          <span>{t('recap.until', { code: recapUntil(recap) })}</span>
          <span>{f.language(recap.language) ?? recap.language}</span>
          {recap.publishedAt && (
            <time dateTime={recap.publishedAt}>
              {t('routes.published', { date: f.date(recap.publishedAt) ?? '' })}
            </time>
          )}
        </p>
        {(detail.canEdit || detail.canPropose || detail.canArchive) && (
          <div className="button-row">
            {detail.canEdit && (
              <>
                <Button asChild size="sm">
                  <Link href={recapHref(id) + '/edit'}>
                    <Pencil size={15} aria-hidden="true" /> {t('common.edit')}
                  </Link>
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={async () => {
                    if (
                      await confirm({
                        message: t('routes.withdrawConfirm'),
                        action: t('routes.withdraw'),
                      })
                    )
                      void run(() => send('', 'DELETE'), t('routes.withdrawn'));
                  }}
                >
                  <Undo2 size={15} aria-hidden="true" /> {t('routes.withdraw')}
                </Button>
              </>
            )}
            {detail.canPropose && (
              <Button asChild size="sm" variant="secondary">
                <Link href={'/recaps/new?from=' + id}>
                  <GitPullRequestArrow size={15} aria-hidden="true" /> {t('routes.suggestChange')}
                </Link>
              </Button>
            )}
            {detail.canArchive && (
              <ArchiveButton
                title={t('recap.archiveTitle')}
                text={t('recap.archiveText')}
                done={t('recap.archived')}
                send={(reason) => send('/archive', 'POST', { reason })}
              />
            )}
          </div>
        )}
      </header>
      <StatusPanel detail={detail} />
      {recap.gate ? (
        <SpoilerGateNotice
          gates={[recap.gate]}
          onReveal={moderator ? reveal : undefined}
          busy={query.isFetching}
        />
      ) : (
        <section className="panel recap-panel" aria-label={t('recap.season')}>
          <RecapText recap={recap} bare />
        </section>
      )}
      {current &&
        (open ? (
          <section className="recap-current" aria-labelledby="recap-current-title">
            <h2 id="recap-current-title">{t('recap.current')}</h2>
            <p className="field-hint">{t('recap.currentHint')}</p>
            {current.gate ? (
              <SpoilerGateNotice
                gates={[current.gate]}
                onReveal={moderator ? reveal : undefined}
                busy={query.isFetching}
                compact
              />
            ) : (
              <RecapText recap={current} />
            )}
          </section>
        ) : (
          <p>
            <Link href={recapHref(current.id)} className="text-link">
              {t('recap.toCurrent')}
            </Link>
          </p>
        ))}
      {detail.canReview && readable && (
        <ReviewForm
          key={detail.revision + (current?.id ?? '')}
          outdated={false}
          send={(input) =>
            send('/reviews', 'POST', {
              ...input,
              revision: detail.revision,
              currentId: current?.id ?? null,
            })
          }
        />
      )}
      {detail.canReview && !readable && <p className="field-hint">{t('recap.revealFirst')}</p>}
      <ReviewHistory reviews={detail.reviews} />
    </div>
  );
}
