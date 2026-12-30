'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { RefreshCw, X } from 'lucide-react';
import { appLinkPath, compareVersions, type AppDownloads } from '@taleshelf/contracts';
import { useQuery } from '@tanstack/react-query';
import { api } from '@taleshelf/ui/api';
import { useTheme } from '@taleshelf/ui/theme';
import { useI18n } from '../../i18n';
import { useSession } from './providers';
import { useToast } from '../shared/feedback/toast';
import { useAppShell } from '../../lib/native/shell-context';
import {
  finishAppAuth,
  nativeLaunchUrl,
  nativeListen,
  nativeMinimize,
  nativeReady,
  nativeTheme,
  onShellUpdate,
  openSystemBrowser,
  rememberLink,
  restartToUpdate,
  startAppAuth,
  systemBrowserAuth,
  type ShellUpdate,
} from '../../lib/native/bridge';

/** Paths where the Android back button leaves the app instead of going back. */
const roots = new Set(['/', '/movies', '/shows', '/community', '/library']);

/**
 * Connects the page to the Taleshelf app around it (renders nothing on the normal web): hides the
 * splash screen once the first real view is there, keeps the status bar in the page theme, sends
 * sign-in and Keycloak account steps to the system browser and redeems the hand-off on return,
 * opens links that the phone hands to the app, maps the Android back button and offers desktop
 * shell updates.
 */
export function NativeShell() {
  const shell = useAppShell();
  const { t } = useI18n();
  const toast = useToast();
  const { loading } = useSession();
  const { resolved } = useTheme();
  const path = usePathname();
  const router = useRouter();
  // The splash also covers the way to the link that started the app.
  const [launching, setLaunching] = useState(true);
  const [opening, startOpening] = useTransition();
  const last = useRef({ url: '', at: 0 });
  const [update, setUpdate] = useState<ShellUpdate | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const downloads = useQuery({
    queryKey: ['apps', 'downloads'],
    queryFn: () => api<AppDownloads>('/apps/downloads'),
    enabled: !!shell,
    staleTime: 3_600_000,
  });

  useEffect(() => {
    if (!shell) return;
    // The splash stays until the session is known, at most a few seconds.
    if (!loading && !launching && !opening) nativeReady();
    const timer = window.setTimeout(nativeReady, 4000);
    return () => window.clearTimeout(timer);
  }, [shell, loading, launching, opening]);

  useEffect(() => {
    if (shell) nativeTheme(resolved);
  }, [shell, resolved]);

  useEffect(() => {
    if (!shell) return;
    // A click on a real link: forms with unsaved input ask first, as with every other link.
    const follow = (target: string) => {
      const link = document.createElement('a');
      link.href = target;
      link.addEventListener('click', (event) => {
        event.preventDefault();
        startOpening(() => router.push(target));
      });
      document.body.append(link);
      link.click();
      link.remove();
    };
    const receive = async (url: string) => {
      // At a cold start the shell reports the same link twice, as launch URL and as event.
      const now = Date.now();
      if (last.current.url === url && now - last.current.at < 3000) return;
      last.current = { url, at: now };
      const target = appLinkPath(url, window.location.origin);
      if (target) {
        const { pathname, search, hash } = window.location;
        if (target !== pathname + search + hash) follow(target);
        return;
      }
      const result = await finishAppAuth(url);
      if (!result) return;
      if ('error' in result) return toast(t('app.loginFailed'), 'error');
      // A full load picks up the new session cookie everywhere.
      window.location.replace(result.path);
    };
    const stops: Promise<() => void>[] = [
      nativeListen<{ url: string }>('appUrlOpen', ({ url }) => {
        rememberLink(url);
        void receive(url);
      }),
      nativeListen<{ canGoBack: boolean }>('backButton', () => {
        const open = document.querySelector(
          '[role="dialog"][data-state="open"], [role="menu"][data-state="open"], [role="listbox"][data-state="open"]',
        );
        if (open) {
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
          return;
        }
        if (roots.has(window.location.pathname) || window.history.length <= 1) nativeMinimize();
        else window.history.back();
      }),
    ];
    void nativeLaunchUrl().then((url) => {
      if (url) void receive(url);
      setLaunching(false);
    });
    // Sign-in, registration and Keycloak's account steps run in the system browser.
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      const anchor = (event.target as Element | null)?.closest?.('a[href]');
      if (!(anchor instanceof HTMLAnchorElement)) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) {
        // Other sites belong in the browser, not inside the app window.
        if (shell.kind === 'desktop' && /^https?:$/.test(url.protocol)) {
          event.preventDefault();
          void openSystemBrowser(url.href);
        }
        return;
      }
      if (!systemBrowserAuth.test(url.pathname)) return;
      event.preventDefault();
      void startAppAuth(url.pathname + url.search, shell);
    };
    document.addEventListener('click', onClick, true);
    const stopUpdates = onShellUpdate(setUpdate);
    return () => {
      document.removeEventListener('click', onClick, true);
      stopUpdates();
      for (const stop of stops) void stop.then((fn) => fn());
    };
  }, [shell, t, toast, router]);

  if (!shell) return null;
  const minimum = downloads.data?.minimumShellVersion;
  const outdated = !!minimum && compareVersions(shell.version, minimum) < 0;
  if (outdated && path !== '/download')
    return (
      <div className="shell-banner is-blocking" role="alert">
        <span>{t('app.outdated')}</span>
        {shell.kind === 'desktop' && shell.channel === 'direct' ? (
          <button
            type="button"
            className="button button-primary button-sm"
            onClick={restartToUpdate}
          >
            <RefreshCw size={15} /> {t('app.outdatedAction')}
          </button>
        ) : null}
      </div>
    );
  if (!update || dismissed) return null;
  return (
    <div className="shell-banner" role="status">
      <span>{t('app.updateReady', { version: update.version })}</span>
      <button type="button" className="button button-primary button-sm" onClick={restartToUpdate}>
        <RefreshCw size={15} /> {t('app.updateRestart')}
      </button>
      <button
        type="button"
        className="icon-button"
        aria-label={t('app.updateLater')}
        title={t('app.updateLater')}
        onClick={() => setDismissed(true)}
      >
        <X size={16} />
      </button>
    </div>
  );
}
