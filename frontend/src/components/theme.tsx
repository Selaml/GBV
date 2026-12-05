import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useSession } from '../app/hooks';
import { setTheme } from '../features/session/sessionSlice';
import { cx } from './kit';

function prefersDark() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
}

/** The theme actually shown: the person's choice, or the device setting. */
export function useResolvedTheme(): 'light' | 'dark' {
  const { theme } = useSession();
  const [system, setSystem] = useState<'light' | 'dark'>(prefersDark() ? 'dark' : 'light');
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const on = () => setSystem(mq.matches ? 'dark' : 'light');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return theme === 'system' ? system : theme;
}

/** Puts the "dark" class on <html>. Nothing is saved on the device. */
export function ThemeSync() {
  const resolved = useResolvedTheme();
  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolved === 'dark');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'dark' ? '#110f1c' : '#faf8ff');
  }, [resolved]);
  return null;
}

export function ThemeToggle({ className, withLabel }: { className?: string; withLabel?: boolean }) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const resolved = useResolvedTheme();
  const next = resolved === 'dark' ? 'light' : 'dark';
  const label = resolved === 'dark' ? t('theme.light') : t('theme.dark');
  return (
    <button
      type="button"
      onClick={() => dispatch(setTheme(next))}
      className={cx(
        'inline-flex items-center gap-2 rounded-md text-[13px] font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground',
        withLabel ? 'h-8 px-2.5' : 'size-8 justify-center',
        className,
      )}
      aria-label={label}
      title={label}
    >
      {resolved === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
      {withLabel && <span>{label}</span>}
    </button>
  );
}
