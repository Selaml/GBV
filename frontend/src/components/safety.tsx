import { LogOut, Phone, ShieldAlert } from 'lucide-react';
import { useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { usePublicSettingsQuery } from '../api/publicApi';
import { useAppDispatch, useSession } from '../app/hooks';
import { wipeAll } from '../app/store';

const EXIT_URL = import.meta.env.VITE_EXIT_URL ?? 'https://www.google.com/search?q=weather+today';

/**
 * Leaves immediately: wipes every bit of in-memory state, blanks the page and
 * replaces the current history entry so Back does not return here.
 */
export function useQuickExit() {
  const dispatch = useAppDispatch();
  return useCallback(() => {
    dispatch(wipeAll());
    try {
      sessionStorage.clear();
    } catch {
      /* ignore */
    }
    document.title = 'Weather';
    document.body.innerHTML = '';
    window.location.replace(EXIT_URL);
  }, [dispatch]);
}

/** inline: a compact button for a top bar (the app with a sidebar); otherwise it floats in the corner. */
export function QuickExitButton({ inline = false }: { inline?: boolean }) {
  const { t } = useTranslation();
  const exit = useQuickExit();
  const presses = useRef<number[]>([]);

  // Esc pressed three times within 1.5 seconds also exits.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const now = Date.now();
      presses.current = [...presses.current.filter((t0) => now - t0 < 1500), now];
      if (presses.current.length >= 3) exit();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [exit]);

  return (
    <button
      onClick={exit}
      title={t('safety.quickExitHint')}
      className={
        inline
          ? 'inline-flex h-8 items-center gap-1.5 rounded-md bg-sos-500 px-3 text-[13px] font-semibold text-white transition hover:bg-sos-600 [&_svg]:size-3.5'
          : 'fixed bottom-4 left-4 z-40 inline-flex h-11 items-center gap-2 rounded-full bg-sos-500 px-5 text-base font-semibold text-white shadow-lg ring-4 ring-background transition hover:bg-sos-600 sm:bottom-6 sm:left-6 [&_svg]:size-4'
      }
    >
      <LogOut className="h-5 w-5" aria-hidden />
      {t('safety.quickExit')}
    </button>
  );
}

/** Signs out and wipes state after a period with no activity. */
export function IdleSignOut({ minutes = 10 }: { minutes?: number }) {
  const { token } = useSession();
  const dispatch = useAppDispatch();
  useEffect(() => {
    if (!token) return;
    let timer = window.setTimeout(fire, minutes * 60_000);
    function fire() {
      dispatch(wipeAll());
      window.location.replace('/');
    }
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(fire, minutes * 60_000);
    };
    const events = ['mousemove', 'keydown', 'touchstart', 'scroll', 'click'];
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [token, minutes, dispatch]);
  return null;
}

export function EmergencyBar() {
  const { t } = useTranslation();
  const { data } = usePublicSettingsQuery();
  const contacts = data?.emergencyContacts ?? [];
  return (
    <div className="border-b border-sos-100 bg-sos-50 text-sos-700">
      <div className="container-page flex flex-wrap items-center gap-x-4 gap-y-0.5 py-1.5 text-xs sm:text-[13px]">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <ShieldAlert className="h-4 w-4" aria-hidden /> {t('safety.emergency')}
        </span>
        {contacts.map((c) => (
          <a key={c.number + c.label} href={`tel:${c.number}`} className="inline-flex items-center gap-1 hover:underline">
            <Phone className="h-3.5 w-3.5" aria-hidden />
            {c.label} <strong>{c.number}</strong>
          </a>
        ))}
      </div>
    </div>
  );
}

/** Keeps the browser tab title neutral on every page. */
export function NeutralTitle() {
  const { data } = usePublicSettingsQuery();
  useEffect(() => {
    document.title = data?.siteName || import.meta.env.VITE_SITE_NAME || 'ለእሷ';
  });
  return null;
}
