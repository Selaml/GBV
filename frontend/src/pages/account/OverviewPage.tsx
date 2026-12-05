import {
  ArrowRight,
  Bell,
  BookOpen,
  CalendarHeart,
  FileText,
  HandHeart,
  MessagesSquare,
  Send,
  Sparkles,
  Stethoscope,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useNotificationsQuery } from '../../api/authApi';
import { useMyHelpQuery } from '../../api/helpApi';
import { useConversationsQuery, useMyReportsQuery } from '../../api/reportsApi';
import { useMyBookingsQuery } from '../../api/therapyApi';
import { useSession } from '../../app/hooks';
import { cx, formatDate } from '../../components/kit';
import { StatusBadge } from '../../components/StatusTimeline';

function Stat({ to, icon: Icon, label, value, sub, tone }: { to: string; icon: LucideIcon; label: string; value: ReactNode; sub?: ReactNode; tone: string }) {
  return (
    <Link to={to} className="group card flex flex-col gap-3 !p-4 transition hover:border-brand-300 hover:shadow-sm">
      <div className="flex items-center justify-between">
        <span className={cx('flex size-8 items-center justify-center rounded-md border border-border bg-muted text-muted-foreground', tone)}>
          <Icon className="size-4" aria-hidden />
        </span>
        <ArrowRight className="size-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-brand-600" aria-hidden />
      </div>
      <div>
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p className="mt-1 text-xl font-semibold tracking-tight text-foreground">{value}</p>
        {sub && <p className="mt-0.5 truncate text-xs text-muted-foreground">{sub}</p>}
      </div>
    </Link>
  );
}

function Action({ to, icon: Icon, label, primary }: { to: string; icon: LucideIcon; label: string; primary?: boolean }) {
  return (
    <Link
      to={to}
      className={cx(
        'flex h-10 items-center gap-2.5 rounded-lg border px-3.5 text-sm font-medium transition',
        primary ? 'border-transparent bg-primary text-primary-foreground hover:bg-primary/90' : 'border-border bg-card text-foreground shadow-xs hover:bg-muted',
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      {label}
    </Link>
  );
}

/** My space → Overview: the most important things at a glance. */
export function OverviewPage() {
  const { t } = useTranslation();
  const { user } = useSession();
  const reports = useMyReportsQuery();
  const convos = useConversationsQuery();
  const bookings = useMyBookingsQuery();
  const help = useMyHelpQuery();
  const notes = useNotificationsQuery();

  const sent = (reports.data ?? []).filter((r) => !r.isDraft);
  const unread = convos.data?.reduce((n, c) => n + c.unread, 0) ?? 0;
  const next = (bookings.data ?? [])
    .filter((b) => b.status === 'BOOKED' && new Date(b.endsAt).getTime() > Date.now())
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
  const freeSessions = help.data?.therapy.sessionsLeft ?? 0;
  const vouchers = (help.data?.vouchers ?? []).filter((v) => v.status === 'ISSUED').length;
  const freeText = [freeSessions ? t('support.freeSessionsLeft', { n: freeSessions }) : '', vouchers ? t('overview.vouchers', { n: vouchers }) : '']
    .filter(Boolean)
    .join(' · ');

  return (
    <div>
      <header className="mb-6 border-b border-border pb-5">
        <p className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Sparkles className="size-3.5 text-brand-600" aria-hidden /> {user?.kind === 'REFERENCE' ? t('shell.signedInWithCode') : t('shell.signedIn')}
        </p>
        <h1 className="text-2xl">{t('shell.hello')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('shell.helloText')}</p>
      </header>

      <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat to="/my/reports" icon={FileText} tone="" label={t('shell.activeReports')} value={sent.length} sub={sent[0] ? formatDate(sent[0].submittedAt) : undefined} />
        <Stat to="/my/messages" icon={MessagesSquare} tone="" label={t('shell.unreadMessages')} value={unread} sub={convos.data?.[0]?.institution.name} />
        <Stat
          to="/my/sessions"
          icon={CalendarHeart}
          tone=""
          label={t('shell.nextSession')}
          value={next ? formatDate(next.startsAt) : '—'}
          sub={next ? `${new Date(next.startsAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} · ${next.therapist?.displayName ?? ''}` : t('shell.noSession')}
        />
        <Stat to="/my/support" icon={HandHeart} tone="" label={t('shell.freeHelp')} value={freeSessions + vouchers} sub={freeText || t('shell.noFreeHelp')} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">{t('shell.latestUpdates')}</h2>
            <Link to="/notifications" className="text-sm font-semibold text-brand-600 hover:underline">{t('shell.seeAll')}</Link>
          </div>
          {sent.length ? (
            <ul className="divide-y divide-border">
              {sent.slice(0, 4).map((r) => (
                <li key={r.id}>
                  <Link to={`/my/reports/${r.id}`} className="flex flex-wrap items-center gap-3 py-3 transition hover:opacity-80">
                    <span className="flex size-9 items-center justify-center rounded-lg bg-brand-50 text-brand-600"><FileText className="size-4" aria-hidden /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-foreground">{r.violenceType ? t(`violence.${r.violenceType}`) : '—'}</span>
                      <span className="block text-xs text-muted-foreground">{formatDate(r.submittedAt, true)}</span>
                    </span>
                    {r.recipients.slice(0, 2).map((x) => <StatusBadge key={x.id} status={x.status} />)}
                  </Link>
                </li>
              ))}
            </ul>
          ) : notes.data?.items.length ? (
            <ul className="divide-y divide-border">
              {notes.data.items.slice(0, 4).map((n) => (
                <li key={n.id} className="flex items-center gap-3 py-3 text-sm">
                  <Bell className="size-4 text-brand-500" aria-hidden />
                  <span className="flex-1">{n.title}</span>
                  <span className="text-xs text-muted-foreground">{formatDate(n.createdAt)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">{t('shell.noUpdates')}</p>
          )}
        </section>

        <section>
          <h2 className="mb-3 text-sm font-medium text-muted-foreground">{t('shell.quickActions')}</h2>
          <div className="grid gap-2">
            <Action to="/report" icon={Send} label={t('shell.newReport')} primary />
            <Action to="/therapy" icon={Stethoscope} label={t('therapy.book')} />
            <Action to="/support/apply" icon={HandHeart} label={t('support.apply')} />
            <Action to="/guidance" icon={BookOpen} label={t('nav.guidance')} />
          </div>
        </section>
      </div>
    </div>
  );
}
