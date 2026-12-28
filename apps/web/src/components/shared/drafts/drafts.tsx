'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Trash2 } from 'lucide-react';
import { Button } from '@taleshelf/ui';
import { api, ApiError } from '@taleshelf/ui/api';
import type {
  EditorDraft,
  EditorDraftKind,
  EditorDraftSaved,
  EditorDraftSummary,
} from '@taleshelf/contracts';
import { useI18n } from '../../../i18n';
import { useRun } from '../../circles/circle-search';
import { useSession } from '../../shell/providers';
import { useConfirm } from '../feedback/confirm';
import { ErrorState } from '../feedback/states';

const paths = {
  LIST: { editor: '/lists/new', overview: '/lists/mine' },
  ROUTE: { editor: '/routes/new', overview: '/routes?tab=mine' },
  RECAP: { editor: '/recaps/new', overview: '/recaps' },
} as const satisfies Record<EditorDraftKind, unknown>;
const draftHref = ({ kind, id }: Pick<EditorDraftSummary, 'kind' | 'id'>) =>
  paths[kind].editor + '?draft=' + id;

/** The draft an editor was opened with. Saving a first one changes the address, not this. */
export function useDraftParam() {
  const params = useSearchParams();
  const [id] = useState(() => {
    const value = params.get('draft');
    return value && /^[0-9a-f-]{36}$/.test(value) ? value : null;
  });
  return id;
}

/** A draft to go on with; one of the other kind counts as unknown. */
export async function loadDraft<T extends { content: EditorDraft }>(
  id: string,
  kind: T['content']['kind'],
): Promise<T> {
  const draft = await api<T>('/drafts/' + id);
  if (draft.content.kind !== kind) throw new ApiError('Entwurf nicht gefunden.', 404);
  return draft;
}

/** Saves what an editor holds, first as a new draft and from then on into the same one. */
export function useDraftSaver(opened: EditorDraftSaved | null) {
  const { session } = useSession();
  const client = useQueryClient();
  const [draft, setDraft] = useState(opened);
  const save = async (content: EditorDraft) => {
    const send = (path: string, method: string, body: unknown) =>
      api<EditorDraftSaved>(
        '/drafts' + path,
        { method, body: JSON.stringify(body) },
        session.csrfToken,
      );
    const create = () => send('', 'POST', { content });
    const saved = await (draft
      ? send('/' + draft.id, 'PUT', { content, revision: draft.revision }).catch(
          (error: unknown) => {
            // Deleted elsewhere in the meantime: what is on the screen still counts.
            if (error instanceof ApiError && error.status === 404) return create();
            throw error;
          },
        )
      : create());
    setDraft(saved);
    // Reloading the page or coming back to it opens the draft.
    window.history.replaceState(null, '', location.pathname + '?draft=' + saved.id);
    await client.invalidateQueries({ queryKey: ['drafts'] });
  };
  return { id: draft?.id ?? null, save };
}

export function useDrafts(kind: EditorDraftKind) {
  const { session } = useSession();
  return useQuery({
    queryKey: ['drafts', kind, session.user?.id ?? null],
    enabled: !!session.user,
    queryFn: () => api<{ items: EditorDraftSummary[] }>('/drafts?kind=' + kind),
  });
}

/** In an empty editor: there is something to go on with. */
export function DraftHint({ kind }: { kind: EditorDraftKind }) {
  const { t, tp } = useI18n();
  const count = useDrafts(kind).data?.items.length;
  if (!count) return null;
  return (
    <p className="field-hint">
      {tp('drafts.waiting', count)}{' '}
      <Link href={paths[kind].overview} className="text-link">
        {t('drafts.show')}
      </Link>
    </p>
  );
}

/** Own drafts above the own proposals; nothing while there are none. */
export function DraftList({ kind }: { kind: EditorDraftKind }) {
  const { t, tp, f } = useI18n();
  const { session } = useSession();
  const client = useQueryClient();
  const confirm = useConfirm();
  const { busy, run } = useRun();
  const query = useDrafts(kind);
  if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const items = query.data?.items;
  if (!items?.length) return null;
  const nameOf = (item: EditorDraftSummary) =>
    [item.title, item.title && item.season && t('season.label', { number: item.season })]
      .filter(Boolean)
      .join(' · ') || t('drafts.untitled');
  const sizeOf = (item: EditorDraftSummary) =>
    item.kind === 'RECAP'
      ? tp('recap.characters', item.count)
      : tp(item.kind === 'LIST' ? 'common.titles' : 'route.steps', item.count);
  const remove = async (item: EditorDraftSummary) => {
    if (
      !(await confirm({
        message: t('drafts.deleteConfirm', { title: nameOf(item) }),
        action: t('drafts.deleteAction'),
      }))
    )
      return;
    await run(async () => {
      await api('/drafts/' + item.id, { method: 'DELETE' }, session.csrfToken);
      await client.invalidateQueries({ queryKey: ['drafts'] });
    }, t('drafts.deleted'));
  };
  return (
    <section className="draft-list" aria-labelledby="drafts-title">
      <h2 id="drafts-title">{t('drafts.title')}</h2>
      <p className="field-hint">{t('drafts.private')}</p>
      <ul className="route-proposals">
        {items.map((item) => (
          <li key={item.id} className="draft-row">
            <Link href={draftHref(item)} className="route-proposal">
              <span className="route-proposal-main">
                <strong className={item.title ? undefined : 'muted'}>{nameOf(item)}</strong>
                <span className="route-card-meta">
                  {[
                    item.listKind && t(`plist.choose.${item.listKind}`),
                    sizeOf(item),
                    item.change && t('routes.isChange'),
                    f.relative(item.updatedAt),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </span>
              <ChevronRight className="route-card-arrow" size={17} aria-hidden="true" />
            </Link>
            <button
              type="button"
              className="icon-button is-danger"
              disabled={busy}
              onClick={() => void remove(item)}
              aria-label={t('drafts.delete', { title: nameOf(item) })}
              title={t('drafts.deleteAction')}
            >
              <Trash2 size={16} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What happened to the thing a draft changes, or to its titles, since it was saved. */
export function DraftNotice({ notes }: { notes: (string | null | undefined | false)[] }) {
  const shown = notes.filter((note) => !!note);
  if (!shown.length) return null;
  return (
    <div className="plist-note" role="status">
      {shown.map((note) => (
        <p key={String(note)}>{note}</p>
      ))}
    </div>
  );
}

export function SaveDraftButton({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  const { t } = useI18n();
  return (
    <Button type="button" variant="secondary" disabled={disabled} onClick={onClick}>
      {t('drafts.save')}
    </Button>
  );
}
