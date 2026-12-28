'use client';
import Link from 'next/link';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { ChevronRight, NotebookText, Plus, Shield } from 'lucide-react';
import { Button } from '@taleshelf/ui';
import { api } from '@taleshelf/ui/api';
import {
  VIEWING_ROUTE_RULE,
  type SeasonRecapGaps,
  type SeasonRecapProposalList,
} from '@taleshelf/contracts';
import { useI18n } from '../../i18n';
import { RoutePoster } from '../routes/route-view';
import { DraftList, useDrafts } from '../shared/drafts/drafts';
import {
  EmptyState,
  ErrorState,
  LoadMore,
  LoginPrompt,
  PageHeader,
} from '../shared/feedback/states';
import { useSession } from '../shell/providers';
import { newRecapHref, RecapProposals } from './recap-view';

function useProposals(scope: 'mine' | 'queue', enabled: boolean) {
  const { session } = useSession();
  const { locale } = useI18n();
  return useInfiniteQuery({
    queryKey: ['season-recap', scope, session.user?.id, locale],
    enabled,
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api<SeasonRecapProposalList>('/season-recaps/' + scope + '?page=' + pageParam),
    getNextPageParam: (last) => last.nextPage ?? undefined,
  });
}
function Proposals({ query, queue }: { query: ReturnType<typeof useProposals>; queue?: boolean }) {
  const { t } = useI18n();
  return (
    <>
      <RecapProposals items={query.data?.pages.flatMap((page) => page.items) ?? []} queue={queue} />
      <LoadMore
        hasMore={query.hasNextPage}
        loading={query.isFetchingNextPage}
        onLoad={() => void query.fetchNextPage()}
        label={t('recap.more')}
        loadingLabel={t('common.loading')}
      />
    </>
  );
}

/** Seasons the member knows and nobody has retold yet: where a recap would help right away. */
function Gaps() {
  const { t, locale } = useI18n();
  const { session } = useSession();
  const query = useQuery({
    queryKey: ['season-recap', 'gaps', session.user?.id, locale],
    enabled: !!session.user,
    queryFn: () => api<SeasonRecapGaps>('/season-recaps/gaps'),
  });
  const items = query.data?.items ?? [];
  if (!items.length) return null;
  return (
    <section className="recap-gaps" aria-labelledby="recap-gaps-title">
      <h2 id="recap-gaps-title">{t('recap.gaps')}</h2>
      <p className="field-hint">{t('recap.gapsHint')}</p>
      <ul>
        {items.map(({ media, season }) => (
          <li key={media.id + season}>
            <Link href={newRecapHref(media.id, season)}>
              <RoutePoster path={media.posterPath} title={media.title} />
              <span>
                <strong>{media.title}</strong>
                <small>{t('season.label', { number: season })}</small>
              </span>
              <ChevronRight size={16} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function RecapsPage() {
  const { t } = useI18n();
  const { session, loading } = useSession();
  const query = useProposals('mine', !!session.user);
  const drafts = useDrafts('RECAP').data?.items.length;
  if (!loading && !session.user)
    return (
      <div className="container page narrow">
        <LoginPrompt title={t('recap.title')} text={t('recap.loginText')} returnTo="/recaps" />
      </div>
    );
  const any = !!query.data?.pages[0]?.items.length;
  return (
    <div className="container page narrow recaps-page">
      <PageHeader
        title={t('recap.title')}
        description={t('recap.lead')}
        actions={
          <Button asChild>
            <Link href="/recaps/new">
              <Plus size={16} aria-hidden="true" /> {t('recap.write')}
            </Link>
          </Button>
        }
      />
      <Gaps />
      <DraftList kind="RECAP" />
      {query.error ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <div className="skeleton skeleton-block" />
      ) : any ? (
        <section aria-labelledby="recap-mine-title">
          <h2 id="recap-mine-title">{t('recap.mine')}</h2>
          <Proposals query={query} />
        </section>
      ) : (
        !drafts && (
          <EmptyState icon={NotebookText} title={t('recap.mineEmpty')} compact>
            <p>{t('recap.mineEmptyText')}</p>
          </EmptyState>
        )
      )}
    </div>
  );
}

export function RecapModeration() {
  const { t } = useI18n();
  const { session, loading } = useSession();
  const allowed = session.roles.some((role) => role === 'admin' || role === 'moderator');
  const query = useProposals('queue', !loading && allowed);
  return (
    <div className="container page narrow review-page">
      <h1 className="mod-title">
        <span className="mod-title-icon" aria-hidden="true">
          <Shield size={20} />
        </span>
        {t('recap.mod.title')}
      </h1>
      <p>
        <Link href="/moderation" className="text-link">
          ← {t('review.moderation')}
        </Link>
      </p>
      {!loading && !allowed ? (
        <p>{t('error.403')}</p>
      ) : (
        <>
          <p className="field-hint">
            {t('routes.rule', VIEWING_ROUTE_RULE)} {t('recap.mod.hint')}
          </p>
          {query.error ? (
            <ErrorState error={query.error} onRetry={() => void query.refetch()} />
          ) : !query.data ? (
            <div className="skeleton skeleton-block" />
          ) : query.data.pages[0]?.items.length ? (
            <Proposals query={query} queue />
          ) : (
            <EmptyState icon={NotebookText} title={t('routes.mod.empty')} />
          )}
        </>
      )}
    </div>
  );
}
