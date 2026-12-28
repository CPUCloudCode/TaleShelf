'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Select } from '@taleshelf/ui';
import { api, ApiError } from '@taleshelf/ui/api';
import {
  episodeCode,
  SEASON_RECAP_LIMITS as LIMITS,
  tidyRecap,
  VIEWING_ROUTE_RULE,
  wordingLanguage,
  type Locale,
  type RecapDraft,
  type RecapDraftDetail,
  type SeasonRecapDetail,
  type SeasonRecapSeason,
  type ViewingRouteMedia,
} from '@taleshelf/contracts';
import { useI18n } from '../../i18n';
import { TitleSearch, useRun } from '../circles/circle-search';
import { titleQuery } from '../routes/list-import';
import { RoutePoster } from '../routes/route-view';
import {
  DraftHint,
  DraftNotice,
  loadDraft,
  SaveDraftButton,
  useDraftParam,
  useDraftSaver,
} from '../shared/drafts/drafts';
import { ErrorState, LoginPrompt } from '../shared/feedback/states';
import { FormBack, FormCancel, useLeaveGuard } from '../shared/forms/form-exit';
import { useSession } from '../shell/providers';
import { recapHref, useRecap, useTitleRecaps } from './recap-view';

interface Content {
  media: ViewingRouteMedia | null;
  season: number | null;
  episode: number | null;
  language: Locale | null;
  text: string;
}
const EMPTY: Content = { media: null, season: null, episode: null, language: null, text: '' };
const mediaOf = ({ id, title, type, posterPath }: ViewingRouteMedia) => ({
  id,
  title,
  type,
  posterPath,
});

/** Season and limit follow what the author has seen: later episodes are not offered at all. */
function useChoice(content: Content, seasons: SeasonRecapSeason[]) {
  const known = seasons.filter(({ reached }) => reached !== null);
  const entry =
    known.find(({ season }) => season === content.season) ??
    (content.season === null ? known.at(-1) : undefined);
  const reached = entry?.reached ?? null;
  return {
    known,
    entry,
    reached,
    episode: reached === null ? null : Math.min(content.episode ?? reached, reached),
  };
}

function EditorForm({
  start,
  detail,
  draft,
  notes,
}: {
  start: Content;
  /** Own open proposal that is being changed. */
  detail: SeasonRecapDetail | undefined;
  draft: RecapDraftDetail | null;
  notes: (string | null)[];
}) {
  const { t, f, locale } = useI18n();
  const { session } = useSession();
  const router = useRouter();
  const client = useQueryClient();
  const { busy, run } = useRun();
  const saver = useDraftSaver(draft);
  const [content, setContent] = useState(start);
  const [tried, setTried] = useState(false);
  const [saved, setSaved] = useState(false);
  const { media, text } = content;
  const language = content.language ?? locale;
  const recaps = useTitleRecaps(media?.id ?? '');
  const { known, entry, reached, episode } = useChoice(content, recaps.data?.seasons ?? []);
  const season = entry?.season ?? content.season;

  const input = { season, episode, language, text: tidyRecap(text) };
  const state = JSON.stringify([media?.id, content.season, content.episode, language, input.text]);
  const [unchanged, setUnchanged] = useState(state);
  const dirty = !saved && state !== unchanged;
  useLeaveGuard(dirty, t('drafts.leave'), t('drafts.leaveAction'));
  const set = (value: Partial<Content>) => setContent((current) => ({ ...current, ...value }));

  const other = entry?.mine.find(
    (item) => item.language === language && item.id !== detail?.recap.id,
  );
  const length = input.text.length;
  const problem = !media
    ? t('recap.errTitle')
    : !entry || episode === null
      ? t('recap.errSeen')
      : other
        ? t('recap.errOpen')
        : length < LIMITS.minText
          ? t('recap.errShort', { count: LIMITS.minText })
          : null;
  const back = detail ? recapHref(detail.recap.id) : '/recaps';

  const saveDraft = () =>
    void run(async () => {
      const value: RecapDraft = {
        kind: 'RECAP',
        mediaId: media?.id ?? null,
        season,
        episode,
        language,
        text: input.text,
        proposal: detail ? { id: detail.recap.id, revision: detail.revision } : null,
      };
      await saver.save(value);
      setUnchanged(state);
    }, t('drafts.saved'));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (problem || !media) return;
    void run(
      async () => {
        const body = { episode, language, text: input.text, draftId: saver.id };
        const { id } = await api<{ id: string }>(
          '/season-recaps' + (detail ? '/' + detail.recap.id : ''),
          {
            method: detail ? 'PUT' : 'POST',
            body: JSON.stringify(
              detail
                ? { ...body, revision: detail.revision }
                : { ...body, mediaId: media.id, season },
            ),
          },
          session.csrfToken,
        );
        setSaved(true);
        await Promise.all(
          ['season-recap', 'drafts'].map((key) => client.invalidateQueries({ queryKey: [key] })),
        );
        router.push(recapHref(id));
      },
      detail ? t('routes.updated') : t('routes.submitted'),
    );
  };

  return (
    <form className="container page narrow route-editor recap-editor" onSubmit={submit}>
      <FormBack href={back} label={t('common.back')} />
      <h1>{detail ? t('routes.editTitle') : t('recap.write')}</h1>
      <p className="lead">{t('recap.editorLead')}</p>
      {!detail && !saver.id && !start.text && <DraftHint kind="RECAP" />}
      <DraftNotice notes={notes} />
      {detail?.decisionReason && (
        <div className="route-state-panel">
          <div>
            <p>{t('routes.statusText.CHANGES_REQUESTED')}</p>
            <q>{detail.decisionReason}</q>
          </div>
        </div>
      )}
      {media ? (
        <div className="recap-choice">
          <div className="route-edit-head">
            <RoutePoster path={media.posterPath} title={media.title} />
            <span className="route-goal-name">
              <strong>{media.title}</strong>
            </span>
            {!detail && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => set({ media: null, season: null, episode: null })}
              >
                {t('recap.otherTitle')}
              </Button>
            )}
          </div>
          {recaps.error ? (
            <ErrorState error={recaps.error} onRetry={() => void recaps.refetch()} />
          ) : !recaps.data ? (
            <div className="skeleton skeleton-line" />
          ) : !known.length || (content.season !== null && !entry) ? (
            <p className="notice">{t('recap.errSeen')}</p>
          ) : null}
          {recaps.data && known.length > 0 && (
            <div className="recap-selects">
              <label className="field">
                <span className="field-label">{t('routes.season')}</span>
                <Select
                  label={t('routes.season')}
                  value={entry ? String(entry.season) : ''}
                  disabled={!!detail}
                  onValueChange={(value) => set({ season: Number(value), episode: null })}
                  options={[
                    ...(entry ? [] : [{ value: '', label: '–' }]),
                    ...known.map((item) => ({
                      value: String(item.season),
                      label: t('season.label', { number: item.season }),
                    })),
                  ]}
                />
              </label>
              {reached !== null && episode !== null && (
                <label className="field">
                  <span className="field-label">{t('recap.limit')}</span>
                  <Select
                    label={t('recap.limit')}
                    value={String(episode)}
                    onValueChange={(value) => set({ episode: Number(value) })}
                    options={Array.from({ length: reached }, (_, index) => ({
                      value: String(index + 1),
                      label: t('routes.episodeNumber', { number: index + 1 }),
                    }))}
                  />
                </label>
              )}
              <label className="field">
                <span className="field-label">{t('recap.language')}</span>
                <Select
                  label={t('recap.language')}
                  value={language}
                  onValueChange={(value) => set({ language: value as Locale })}
                  options={wordingLanguage.options.map((code) => ({
                    value: code,
                    label: f.language(code) ?? code,
                  }))}
                />
              </label>
            </div>
          )}
          {season !== null && episode !== null && (
            <p className="field-hint">
              {t('recap.limitHint', { code: episodeCode({ season, episode }) })}
            </p>
          )}
          {other ? (
            <p className="notice">
              {t('recap.errOpen')}{' '}
              <Link href={recapHref(other.id)} className="text-link">
                {t('recap.toProposal')}
              </Link>
            </p>
          ) : (
            entry?.languages.includes(language) && (
              <p className="notice">
                {t('recap.replaces')}{' '}
                {entry.recap?.language === language && (
                  <Link href={recapHref(entry.recap.id)} className="text-link" target="_blank">
                    {t('recap.showCurrent')}
                  </Link>
                )}
              </p>
            )
          )}
        </div>
      ) : (
        <div className="route-edit-add">
          <TitleSearch
            type="TV"
            label={t('recap.search')}
            onPick={(item) => set({ media: mediaOf(item), season: null, episode: null })}
            taken={[]}
            autoFocus={false}
          />
        </div>
      )}
      <label className="field">
        <span className="field-label">{t('recap.text')}</span>
        <textarea
          rows={12}
          lang={language}
          value={text}
          maxLength={LIMITS.maxText}
          placeholder={t('recap.placeholder')}
          onChange={(event) => set({ text: event.target.value })}
        />
        <span className="field-hint recap-count">
          <span>{t('recap.rules')}</span>
          <span>
            {length}/{LIMITS.maxText}
          </span>
        </span>
      </label>
      <div className="route-edit-submit">
        {tried && problem && (
          <p className="form-error" role="alert">
            {problem}
          </p>
        )}
        <p className="field-hint">
          {t('routes.rule', VIEWING_ROUTE_RULE)} {detail && t('routes.revisionHint')}{' '}
          <Link href="/guidelines" className="text-link">
            {t('footer.guidelines')}
          </Link>
        </p>
        <div className="button-row end">
          <FormCancel
            href={back}
            dirty={dirty}
            message={t('drafts.leave')}
            action={t('drafts.leaveAction')}
          />
          <SaveDraftButton disabled={busy || (!media && !length)} onClick={saveDraft} />
          <Button type="submit" disabled={busy}>
            {detail ? t('routes.resubmit') : t('routes.submit')}
          </Button>
        </div>
      </div>
    </form>
  );
}

const contentOf = ({ recap, media }: SeasonRecapDetail): Content => ({
  media: mediaOf(media),
  season: recap.season,
  episode: recap.episode,
  language: recap.language,
  text: recap.text ?? '',
});

/**
 * New recap, optionally for a season (`title`, `season`) or based on a published one (`from`), or
 * an own open proposal (`id`). An own draft in the address goes on where it was left.
 */
export function RecapEditor({
  id = null,
  from = null,
  title = null,
  season = null,
}: {
  id?: string | null;
  from?: string | null;
  title?: string | null;
  season?: number | null;
}) {
  const { t, locale } = useI18n();
  const { session, loading } = useSession();
  const draftId = useDraftParam();
  const saved = useQuery({
    queryKey: ['season-recap-draft', draftId, session.user?.id, locale],
    enabled: !loading && !!session.user && !!draftId,
    // Read once: the editor holds what is newer.
    staleTime: Infinity,
    gcTime: 0,
    queryFn: () => loadDraft<RecapDraftDetail>(draftId!, 'RECAP'),
  });
  const draft = saved.data;
  const source = draftId ? (draft?.content.proposal?.id ?? null) : (id ?? from);
  const query = useRecap(source);
  const start = useQuery({
    ...titleQuery(title ?? ''),
    enabled: !!session.user && !!title && !source && !draftId,
  });
  if (!loading && !session.user)
    return (
      <div className="container page narrow">
        <LoginPrompt
          title={t('recap.write')}
          text={t('recap.loginText')}
          returnTo={
            draftId
              ? '/recaps/new?draft=' + draftId
              : id
                ? recapHref(id) + '/edit'
                : from
                  ? '/recaps/new?from=' + from
                  : '/recaps/new' +
                    (title ? '?title=' + title + (season ? '&season=' + season : '') : '')
          }
        />
      </div>
    );
  // A draft outlives the proposal it was meant to change.
  const gone = !!draft && query.error instanceof ApiError && query.error.status === 404;
  const failed = saved.error ? saved : query.error && !gone ? query : start.error ? start : null;
  if (failed)
    return (
      <div className="container page narrow">
        <ErrorState error={failed.error} onRetry={() => void failed.refetch()} />
      </div>
    );
  if (loading || (draftId && !draft) || (source && !gone && !query.data) || start.isLoading)
    return (
      <div className="container page narrow">
        <div className="skeleton skeleton-block" />
      </div>
    );
  const detail = gone ? undefined : query.data;
  if (draft) {
    const { content } = draft;
    const open = detail?.canEdit ? detail : undefined;
    return (
      <EditorForm
        key={draft.id}
        start={{ ...content, media: draft.media && mediaOf(draft.media) }}
        detail={open}
        draft={draft}
        notes={[
          source && !open ? t('drafts.orphan') : null,
          open && open.revision !== content.proposal?.revision ? t('drafts.changed') : null,
        ]}
      />
    );
  }
  if (detail && (id ? !detail.canEdit : !detail.canPropose))
    return (
      <div className="container page narrow">
        <p>{t('routes.closed')}</p>
        <Link href={recapHref(detail.recap.id)} className="text-link">
          {t('recap.open')}
        </Link>
      </div>
    );
  return (
    <EditorForm
      key={source ?? 'new'}
      start={
        detail
          ? contentOf(detail)
          : { ...EMPTY, media: start.data?.type === 'TV' ? mediaOf(start.data) : null, season }
      }
      detail={id ? detail : undefined}
      draft={null}
      notes={[]}
    />
  );
}
