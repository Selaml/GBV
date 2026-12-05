import {
  Bell,
  BookOpen,
  CalendarDays,
  ChevronDown,
  EyeOff,
  Globe,
  HandHeart,
  Hospital,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  MessagesSquare,
  Stethoscope,
  User,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useNotificationsQuery } from '../api/authApi';
import { usePublicSettingsQuery } from '../api/publicApi';
import { STAFF_ROLES, type Lang } from '../api/types';
import { useAppDispatch, useSession } from '../app/hooks';
import { wipeAll } from '../app/store';
import { setLanguage } from '../features/session/sessionSlice';
import i18n, { LANGUAGES } from '../i18n';
import { ChatLauncher } from './Chat';
import { EmergencyBar, IdleSignOut, NeutralTitle, QuickExitButton } from './safety';
import { ThemeToggle } from './theme';
import { cx } from './kit';

export function Logo({ dark }: { dark?: boolean }) {
  const { data } = usePublicSettingsQuery();
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" className="size-7 shrink-0" aria-hidden>
        <defs>
          <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#6366f1" />
            <stop offset="1" stopColor="#4338ca" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="30" height="30" rx="9" fill={dark ? '#ffffff' : 'url(#logo-g)'} />
        {/* A hand carrying a heart */}
        <g transform="translate(4.6 5) scale(0.95)" fill="none" stroke={dark ? '#4338ca' : '#ffffff'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 14h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 16" />
          <path d="m7 20 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9" />
          <path d="m2 15 6 6" />
          <path d="M19.5 8.5c.7-.7 1.5-1.6 1.5-2.7A2.7 2.7 0 0 0 16 4a2.7 2.7 0 0 0-5 1.8c0 1.2.8 2 1.5 2.8L16 12Z" fill="#fda4af" stroke="#fda4af" />
        </g>
      </svg>
      <span className={cx('text-[15px] font-semibold tracking-tight', dark ? 'text-white' : 'text-foreground')}>
        {data?.siteName ?? import.meta.env.VITE_SITE_NAME ?? 'ለእሷ'}
      </span>
    </Link>
  );
}

export function LanguageSwitcher({ compact }: { compact?: boolean }) {
  const { language } = useSession();
  const dispatch = useAppDispatch();
  return (
    <label className="relative inline-flex items-center">
      <Globe className="pointer-events-none absolute left-2.5 h-4 w-4 text-brand-500" aria-hidden />
      <span className="sr-only">Language</span>
      <select
        value={language}
        onChange={(e) => dispatch(setLanguage(e.target.value as Lang))}
        className={cx('h-8 w-full cursor-pointer appearance-none rounded-md border border-border bg-card pr-3 pl-8 text-[13px] font-medium text-foreground transition hover:border-brand-300', compact && 'max-w-36')}
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Keeps i18next and <html lang> in step with the language in the store. */
export function LanguageSync() {
  const { language } = useSession();
  useEffect(() => {
    void i18n.changeLanguage(language);
    document.documentElement.lang = language;
  }, [language]);
  return null;
}

/** Closes a popover on outside click, Escape, or navigation. */
function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return { open, setOpen, ref };
}

interface NavItem {
  to: string;
  label: string;
  text?: string;
  icon: LucideIcon;
}

function NavMenu({ label, items, active }: { label: string; items: NavItem[]; active: boolean }) {
  const { open, setOpen, ref } = usePopover();
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={cx(
          'flex h-8 items-center gap-1 rounded-md px-3 text-[13px] font-medium transition',
          active || open ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground',
        )}
      >
        {label} <ChevronDown className={cx('h-4 w-4 transition', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <div className="absolute left-0 z-30 mt-2 w-[22rem] rounded-xl border border-border bg-popover p-2 shadow-xl animate-in fade-in-0 zoom-in-95">
          {items.map((i) => (
            <Link key={i.to} to={i.to} className="flex gap-3 rounded-xl p-3 hover:bg-brand-50">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-muted text-foreground">
                <i.icon className="h-4.5 w-4.5" aria-hidden />
              </span>
              <span>
                <span className="block text-sm font-semibold text-brand-950">{i.label}</span>
                {i.text && <span className="block text-xs text-brand-600">{i.text}</span>}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function NotificationsBell() {
  const { data } = useNotificationsQuery(undefined, { pollingInterval: 60_000 });
  return (
    <Link to="/notifications" className="relative rounded-xl p-2 text-brand-700 hover:bg-brand-50" aria-label="Updates">
      <Bell className="h-5 w-5" />
      {!!data?.unread && (
        <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-300 px-1 text-[10px] font-semibold text-brand-950">
          {data.unread}
        </span>
      )}
    </Link>
  );
}

function useSignOut() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  return () => {
    dispatch(wipeAll());
    navigate('/');
  };
}

function AccountMenu() {
  const { t } = useTranslation();
  const { user } = useSession();
  const signOut = useSignOut();
  const { open, setOpen, ref } = usePopover();
  if (!user) return null;
  const isStaff = user.roles.some((r) => STAFF_ROLES.includes(r));
  const name = user.kind === 'REFERENCE' ? t('auth.privateAccount') : user.username;
  const item = 'flex items-center gap-2 px-4 py-2 text-sm font-semibold text-brand-900 hover:bg-brand-50';
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 rounded-full border border-brand-200 bg-card px-4 py-2 text-sm font-semibold text-brand-900 hover:border-brand-400"
        aria-expanded={open}
      >
        {user.kind === 'REFERENCE' ? <KeyRound className="h-4 w-4 text-brand-500" aria-hidden /> : <User className="h-4 w-4 text-brand-500" aria-hidden />}
        <span className="max-w-32 truncate">{t('nav.mySpace')}</span>
        <ChevronDown className="h-4 w-4" aria-hidden />
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-60 overflow-hidden rounded-xl border border-brand-100 bg-card py-2 shadow-soft">
          <p className="truncate px-4 pt-1 pb-2 text-xs font-semibold text-brand-500">{name}</p>
          <Link to="/my" className={item}><User className="h-4 w-4" /> {t('nav.mySpace')}</Link>
          {isStaff && <Link to="/staff" className={item}><LayoutDashboard className="h-4 w-4" /> {t('nav.staffPortal')}</Link>}
          {user.roles.includes('THERAPIST') && <Link to="/therapist" className={item}><Stethoscope className="h-4 w-4" /> {t('nav.therapistArea')}</Link>}
          <hr className="my-1 border-brand-100" />
          <button onClick={signOut} className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm font-semibold text-sos-600 hover:bg-sos-50">
            <LogOut className="h-4 w-4" /> {t('nav.signOut')}
          </button>
        </div>
      )}
    </div>
  );
}

function PrivacyTip() {
  const { t } = useTranslation();
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  return (
    <div className="border-b border-border bg-muted/60">
      <div className="container-page flex items-start gap-2 py-1.5 text-xs text-muted-foreground sm:text-[13px]">
        <EyeOff className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <p className="flex-1">{t('safety.privateTip')}</p>
        <button onClick={() => setHidden(true)} aria-label="Dismiss" className="rounded p-0.5 hover:bg-brand-100">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export function useNavGroups() {
  const { t } = useTranslation();
  const help: NavItem[] = [
    { to: '/guidance', label: t('nav.guidance'), text: t('home.cardGuidanceText'), icon: BookOpen },
    { to: '/directory', label: t('nav.directory'), text: t('home.cardDirectoryText'), icon: Hospital },
    { to: '/therapy', label: t('nav.therapy'), text: t('home.cardTherapyText'), icon: Stethoscope },
    { to: '/support', label: t('nav.support'), text: t('support.subtitle'), icon: HandHeart },
    { to: '/ask', label: t('nav.assistant'), text: t('assistant.subtitle'), icon: MessageCircle },
  ];
  const community: NavItem[] = [
    { to: '/community', label: t('nav.community'), text: t('community.subtitle'), icon: MessagesSquare },
    { to: '/events', label: t('nav.events'), text: t('events.subtitle'), icon: CalendarDays },
  ];
  return { help, community };
}

export function PublicLayout() {
  const { t } = useTranslation();
  const { user } = useSession();
  const signOut = useSignOut();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const { help, community } = useNavGroups();
  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);
  const inGroup = (items: NavItem[]) => items.some((i) => location.pathname.startsWith(i.to));

  return (
    <div className="flex min-h-screen flex-col">
      <NeutralTitle />
      <IdleSignOut minutes={10} />
      <EmergencyBar />
      <PrivacyTip />
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/80 backdrop-blur-xl">
        <div className="container-page flex h-14 items-center gap-2">
          <Logo />
          <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Main">
            <NavMenu label={t('nav.getHelp')} items={help} active={inGroup(help)} />
            <NavMenu label={t('nav.communityGroup')} items={community} active={inGroup(community)} />
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <div className="hidden md:block">
              <LanguageSwitcher />
            </div>
            <ThemeToggle />
            <Link to="/report" className="hidden h-8 items-center rounded-md bg-primary px-3.5 text-[13px] font-medium text-primary-foreground transition hover:bg-primary/90 sm:inline-flex">
              {t('nav.report')}
            </Link>
            {user ? (
              <>
                <NotificationsBell />
                <div className="hidden sm:block">
                  <AccountMenu />
                </div>
              </>
            ) : (
              <Link to="/login" className="hidden h-8 items-center rounded-md border border-border bg-card px-3.5 text-[13px] font-medium text-foreground shadow-xs transition hover:bg-muted sm:inline-flex">
                {t('nav.signIn')}
              </Link>
            )}
            <button className="rounded-xl p-2 text-brand-900 hover:bg-brand-50 lg:hidden" onClick={() => setMenuOpen((o) => !o)} aria-label={t('nav.menu')} aria-expanded={menuOpen}>
              {menuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
        {menuOpen && (
          <div className="max-h-[80vh] overflow-y-auto border-t border-brand-100 bg-card lg:hidden">
            <nav className="container-page grid gap-1 py-4" aria-label="Mobile">
              <Link to="/report" className="mb-2 rounded-xl bg-cta px-4 py-3 text-center font-semibold text-white">
                {t('nav.report')}
              </Link>
              {user ? (
                <Link to="/my" className="rounded-xl bg-brand-50 px-4 py-3 text-center font-semibold text-brand-900">{t('nav.mySpace')}</Link>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link to="/login" className="rounded-xl border border-brand-100 px-4 py-3 text-center font-semibold text-brand-900">{t('nav.signIn')}</Link>
                  <Link to="/login?with=code" className="rounded-xl border border-brand-100 px-4 py-3 text-center font-semibold text-brand-900">{t('auth.tabCode')}</Link>
                </div>
              )}
              {[
                { title: t('nav.getHelp'), items: help },
                { title: t('nav.communityGroup'), items: community },
              ].map((g) => (
                <div key={g.title} className="mt-3">
                  <p className="px-4 pb-1 text-xs font-semibold tracking-widest text-brand-500 uppercase">{g.title}</p>
                  {g.items.map((n) => (
                    <Link key={n.to} to={n.to} className="flex items-center gap-3 rounded-xl px-4 py-2.5 font-semibold text-brand-900 hover:bg-brand-50">
                      <n.icon className="h-4 w-4 text-brand-500" aria-hidden /> {n.label}
                    </Link>
                  ))}
                </div>
              ))}
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-brand-100 px-4 pt-4">
                <LanguageSwitcher />
                {user && (
                  <button onClick={signOut} className="text-sm font-semibold text-sos-600">{t('nav.signOut')}</button>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>
      <main className="flex-1 pb-24">
        <Outlet />
      </main>
      <footer className="border-t border-border bg-card">
        <div className="container-page grid gap-8 pt-12 pb-28 text-sm text-brand-700 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-3 max-w-sm">{t('footer.privacy')}</p>
            <p className="mt-3 max-w-sm text-muted-foreground">{t('footer.note')}</p>
          </div>
          <div>
            <p className="mb-3 font-semibold text-brand-950">{t('nav.getHelp')}</p>
            <ul className="space-y-2">
              {help.map((n) => <li key={n.to}><Link to={n.to} className="hover:text-brand-950">{n.label}</Link></li>)}
            </ul>
          </div>
          <div>
            <p className="mb-3 font-semibold text-brand-950">{t('nav.report')}</p>
            <ul className="space-y-2">
              <li><Link to="/report" className="hover:text-brand-950">{t('home.ctaReport')}</Link></li>
              <li><Link to="/login?with=code" className="hover:text-brand-950">{t('nav.track')}</Link></li>
              {community.map((n) => <li key={n.to}><Link to={n.to} className="hover:text-brand-950">{n.label}</Link></li>)}
              <li><Link to="/therapy/apply" className="hover:text-brand-950">{t('therapy.becomeTherapist')}</Link></li>
            </ul>
          </div>
        </div>
      </footer>
      <QuickExitButton />
      <ChatLauncher />
    </div>
  );
}
