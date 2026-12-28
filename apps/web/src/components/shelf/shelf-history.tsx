'use client';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { Button, Dialog } from '@taleshelf/ui';
import { api } from '@taleshelf/ui/api';
import type { ShelfHistory } from '@taleshelf/contracts';
import { useI18n } from '../../i18n';
import { TitleCover } from '../lists/list-parts';
import { useToast } from '../shared/feedback/toast';
import { useSession } from '../shell/providers';
import { shelfTitle } from './shelf-parts';

/** What used to stand on the own shelf; only for its owner. */
export function useShelfHistory(enabled: boolean) {
  const { locale } = useI18n();
  const { session } = useSession();
  return useQuery({
    queryKey: ['shelf-history', session.user?.id ?? null, locale],
    enabled: enabled && !!session.user,
    queryFn: () => api<ShelfHistory>('/me/shelf/history'),
  });
}

export function ShelfHistoryDialog({
  history,
  onClose,
}: {
  history: ShelfHistory;
  onClose: () => void;
}) {
  const { t, f, error } = useI18n();
  const client = useQueryClient();
  const toast = useToast();
  const forget = async (id: string) => {
    try {
      await api('/me/shelf/history/' + id, { method: 'DELETE' });
      await client.invalidateQueries({ queryKey: ['shelf-history'] });
    } catch (failure) {
      toast(error(failure), 'error');
    }
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={t('shelf.history')}
      description={t('shelf.historyText')}
      closeLabel={t('common.close')}
    >
      {history.items.length ? (
        <ul className="shelf-history">
          {history.items.map((item) => {
            const { name, href } = shelfTitle(item.title);
            return (
              <li key={item.id}>
                <Link href={href} className="shelf-history-cover" tabIndex={-1} aria-hidden="true">
                  <TitleCover item={item.title} small />
                </Link>
                <div>
                  <Link href={href}>{name}</Link>
                  <small>
                    {t(`shelf.board.${item.kind}`)} · {f.date(item.since.slice(0, 10))} –{' '}
                    {f.date(item.until.slice(0, 10))}
                  </small>
                  {item.note && <p>{item.note}</p>}
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label={t('shelf.historyRemove', { title: name })}
                  onClick={() => void forget(item.id)}
                >
                  <Trash2 size={16} />
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="muted">{t('shelf.historyEmpty')}</p>
      )}
    </Dialog>
  );
}
