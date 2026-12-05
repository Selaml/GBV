import { CalendarDays, CalendarPlus, Globe, MapPin, Users } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { API_URL, errorMessage } from '../../api/baseApi';
import {
  useEventQuery,
  useEventsQuery,
  useRegisterEventMutation,
  useSubmitPartnerEventMutation,
  useUnregisterEventMutation,
  type EventInput,
} from '../../api/communityApi';
import { useSession } from '../../app/hooks';
import { Alert, Badge, Button, ButtonLink, EmptyState, PageHeader, Spinner, TextArea, TextInput, formatDate } from '../../components/kit';

export function EventsPage() {
  const { t } = useTranslation();
  const { data, isLoading } = useEventsQuery();
  return (
    <div className="container-page py-12">
      <PageHeader title={t('events.title')} subtitle={t('events.subtitle')} actions={<ButtonLink to="/events/submit" variant="secondary">{t('events.submit')}</ButtonLink>} />
      {isLoading ? <Spinner /> : !data?.length ? <EmptyState icon={<CalendarDays />} title={t('common.empty')} /> : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {data.map((e) => {
            const d = new Date(e.startsAt);
            return (
              <Link key={e.id} to={`/events/${e.id}`} className="card flex gap-4 transition hover:-translate-y-0.5 hover:shadow-md">
                <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl border border-border bg-muted text-foreground">
                  <span className="text-xs font-semibold uppercase">{d.toLocaleString(undefined, { month: 'short' })}</span>
                  <span className="font-display text-2xl font-semibold">{d.getDate()}</span>
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg">{e.title}</h2>
                  <p className="text-sm text-brand-600">{d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {e.onlineLink ? t('events.online') : e.location}</p>
                  <p className="mt-1 text-sm text-brand-500">{e.organizer}</p>
                  {e.isRegistered && <Badge tone="green" className="mt-2">{t('events.registered')}</Badge>}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function EventDetailPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const { token } = useSession();
  const navigate = useNavigate();
  const { data: e, isLoading } = useEventQuery(id);
  const [register, regState] = useRegisterEventMutation();
  const [unregister] = useUnregisterEventMutation();
  if (isLoading) return <Spinner />;
  if (!e) return <div className="container-page py-12"><EmptyState title={t('common.empty')} /></div>;
  return (
    <div className="container-page max-w-3xl py-10">
      <Link to="/events" className="text-sm font-semibold text-brand-700 hover:underline">← {t('events.title')}</Link>
      <h1 className="mt-4 text-3xl">{e.title}</h1>
      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-brand-700">
        <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4" />{formatDate(e.startsAt, true)} – {new Date(e.endsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        {e.location && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" />{e.location}</span>}
        {e.onlineLink && <span className="inline-flex items-center gap-1.5"><Globe className="h-4 w-4" />{t('events.online')}</span>}
        <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4" />{t('events.spots', { count: e.registered ?? 0 })}{e.capacity ? ` / ${e.capacity}` : ''}</span>
      </div>
      <p className="mt-2 text-sm text-brand-500">{t('events.organizer')}: {e.organizer}</p>
      <p className="mt-6 text-lg whitespace-pre-wrap text-brand-900">{e.description}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        {e.isRegistered ? (
          <>
            <Badge tone="green" className="!px-4 !py-2 !text-sm">{t('events.registered')}</Badge>
            <Button variant="ghost" onClick={() => void unregister(e.id)}>{t('events.unregister')}</Button>
            {e.onlineLink && <a href={e.onlineLink} target="_blank" rel="noreferrer noopener" className="rounded-xl bg-brand-800 px-4 py-2.5 font-semibold text-white">{t('events.online')} ↗</a>}
          </>
        ) : (
          <Button variant="accent" loading={regState.isLoading} onClick={() => (token ? void register(e.id) : navigate('/login', { state: { from: `/events/${e.id}` } }))}>
            {t('events.register')}
          </Button>
        )}
        <a href={`${API_URL}/events/${e.id}/calendar.ics`} className="inline-flex items-center gap-2 rounded-xl border border-brand-200 bg-card px-4 py-2.5 font-semibold text-brand-800 hover:bg-brand-50">
          <CalendarPlus className="h-4 w-4" /> {t('events.addToCalendar')}
        </a>
      </div>
      {regState.error && <Alert tone="error" className="mt-4">{errorMessage(regState.error)}</Alert>}
    </div>
  );
}

export function EventForm({ onSubmit, loading, error }: { onSubmit: (v: EventInput) => void; loading: boolean; error?: unknown }) {
  const [v, setV] = useState({ title: '', description: '', date: '', start: '09:00', end: '11:00', location: '', onlineLink: '', organizer: '', capacity: '' });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          title: v.title,
          description: v.description,
          startsAt: new Date(`${v.date}T${v.start}`).toISOString(),
          endsAt: new Date(`${v.date}T${v.end}`).toISOString(),
          location: v.location || undefined,
          onlineLink: v.onlineLink || undefined,
          organizer: v.organizer,
          capacity: v.capacity ? Number(v.capacity) : undefined,
        });
      }}
    >
      <TextInput label="Title" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} required />
      <TextArea label="Description" rows={4} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} required />
      <div className="grid gap-x-3 sm:grid-cols-3">
        <TextInput label="Date" type="date" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required />
        <TextInput label="Starts" type="time" value={v.start} onChange={(e) => setV({ ...v, start: e.target.value })} required />
        <TextInput label="Ends" type="time" value={v.end} onChange={(e) => setV({ ...v, end: e.target.value })} required />
      </div>
      <div className="grid gap-x-3 sm:grid-cols-2">
        <TextInput label="Place" value={v.location} onChange={(e) => setV({ ...v, location: e.target.value })} optional />
        <TextInput label="Online link" type="url" value={v.onlineLink} onChange={(e) => setV({ ...v, onlineLink: e.target.value })} optional />
        <TextInput label="Organizer" value={v.organizer} onChange={(e) => setV({ ...v, organizer: e.target.value })} required />
        <TextInput label="Capacity" type="number" min={1} value={v.capacity} onChange={(e) => setV({ ...v, capacity: e.target.value })} optional />
      </div>
      {!!error && <Alert tone="error" className="mb-3">{errorMessage(error)}</Alert>}
      <Button type="submit" loading={loading}>Save event</Button>
    </form>
  );
}

export function SubmitEventPage() {
  const { t } = useTranslation();
  const { token } = useSession();
  const [submit, { isLoading, error, isSuccess }] = useSubmitPartnerEventMutation();
  if (!token) return <div className="container-page max-w-xl py-16"><Alert>{t('common.signInToContinue')}</Alert><ButtonLink to="/login" className="mt-4">{t('nav.signIn')}</ButtonLink></div>;
  return (
    <div className="container-page max-w-3xl py-12">
      <PageHeader title={t('events.submit')} subtitle="Partner organisations can propose events. An event manager reviews each one before it is published." />
      {isSuccess ? <Alert tone="success">{t('events.submitted')}</Alert> : <div className="card"><EventForm loading={isLoading} error={error} onSubmit={(v) => void submit(v)} /></div>}
    </div>
  );
}
