import { CalendarClock, Clock, Globe, KeyRound, Lock, ShieldCheck, Users, Video } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { errorMessage } from '../../api/baseApi';
import {
  useBookingQuery,
  useCancelBookingMutation,
  useCreateBookingMutation,
  useGroupsQuery,
  useJoinGroupMutation,
  useLeaveGroupMutation,
  useMyBookingsQuery,
  useMyGroupsQuery,
  useRescheduleBookingMutation,
  useTherapistQuery,
  useTherapistsQuery,
} from '../../api/therapyApi';
import type { Booking, GroupSessionInfo, SessionMode, Slot } from '../../api/types';
import { useMyHelpQuery } from '../../api/helpApi';
import { useSession } from '../../app/hooks';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Checkbox,
  EmptyState,
  Modal,
  PageHeader,
  Spinner,
  Tabs,
  TextArea,
  TextInput,
  cx,
  formatDate,
} from '../../components/kit';

const LANG_LABEL: Record<string, string> = { en: 'English', am: 'አማርኛ', om: 'Afaan Oromoo', ti: 'ትግርኛ' };

export function TherapyPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'therapists' | 'groups'>('therapists');
  const [language, setLanguage] = useState('');
  const [gender, setGender] = useState('');
  const [mode, setMode] = useState<SessionMode | ''>('');
  const [freeOnly, setFreeOnly] = useState(false);
  const [specialty, setSpecialty] = useState('');
  const { data, isLoading } = useTherapistsQuery({ language, gender, mode, freeOnly, specialty }, { skip: tab !== 'therapists' });

  return (
    <div className="container-page py-12">
      <PageHeader
        title={t('therapy.title')}
        subtitle={t('therapy.subtitle')}
        actions={<ButtonLink to="/my/sessions" variant="secondary" icon={<KeyRound className="h-4 w-4" />}>{t('therapy.manage')}</ButtonLink>}
      />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'therapists', label: t('nav.therapy') }, { value: 'groups', label: t('therapy.groups') }]} />
      {tab === 'groups' ? (
        <GroupsList />
      ) : (
        <>
          <div className="card mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input className="input" placeholder={t('therapy.specialty')} value={specialty} onChange={(e) => setSpecialty(e.target.value)} aria-label={t('therapy.specialty')} />
            <select className="input" value={language} onChange={(e) => setLanguage(e.target.value)} aria-label={t('therapy.language')}>
              <option value="">{t('therapy.language')}: {t('common.all')}</option>
              {Object.entries(LANG_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <select className="input" value={gender} onChange={(e) => setGender(e.target.value)} aria-label={t('therapy.gender')}>
              <option value="">{t('therapy.gender')}: {t('common.all')}</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
              <option value="other">Other</option>
            </select>
            <select className="input" value={mode} onChange={(e) => setMode(e.target.value as SessionMode | '')} aria-label={t('therapy.mode')}>
              <option value="">{t('therapy.mode')}: {t('common.all')}</option>
              <option value="ONLINE">{t('therapy.online')}</option>
              <option value="IN_PERSON">{t('therapy.inPerson')}</option>
            </select>
            <Checkbox checked={freeOnly} onChange={setFreeOnly} label={t('therapy.freeOnly')} />
          </div>
          {isLoading ? (
            <Spinner />
          ) : !data?.length ? (
            <EmptyState title={t('common.empty')} />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {data.map((th) => (
                <Link key={th.id} to={`/therapy/${th.id}`} className="card flex flex-col transition hover:-translate-y-0.5 hover:shadow-md">
                  <div className="mb-3 flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-100 font-display text-lg font-semibold text-brand-700">
                      {th.displayName.slice(0, 1)}
                    </div>
                    <div>
                      <h2 className="text-lg">{th.displayName}</h2>
                      <Badge tone="green"><ShieldCheck className="h-3 w-3" /> {t('common.verified')}</Badge>
                    </div>
                  </div>
                  <p className="line-clamp-3 text-sm text-brand-700">{th.bio}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {th.specialties.map((s) => <span key={s} className="rounded-lg bg-brand-50 px-2 py-0.5 text-xs text-brand-700">{s}</span>)}
                  </div>
                  <div className="mt-auto space-y-1 pt-4 text-sm text-brand-700">
                    <p className="flex items-center gap-1.5"><Globe className="h-4 w-4" />{th.languages.map((l) => LANG_LABEL[l] ?? l).join(', ')}</p>
                    <p className="flex items-center gap-1.5"><Lock className="h-4 w-4" aria-hidden /> {t('call.secureCall')}</p>
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-brand-900">{th.pricePerSession <= 0 ? t('common.free') : t('therapy.perSession', { price: th.pricePerSession })}</span>
                      {!!th.donatedSessionsPerMonth && <Badge tone="green">{t('therapy.donates')}</Badge>}
                    </p>
                    <p className="flex items-center gap-1.5 font-semibold text-brand-900">
                      <Clock className="h-4 w-4" />
                      {th.nextAvailable ? t('therapy.nextAvailable', { date: formatDate(th.nextAvailable, true) }) : t('therapy.noSlots')}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
          <p className="mt-8 text-center text-sm">
            <Link to="/therapy/apply" className="font-semibold text-brand-700 underline">{t('therapy.becomeTherapist')}</Link>
          </p>
        </>
      )}
    </div>
  );
}

function GroupsList() {
  const { data: myHelp } = useMyHelpQuery(undefined, { skip: !useSession().token });
  const groupFree = !!myHelp?.therapy.groupAccess;
  const { t } = useTranslation();
  const { token } = useSession();
  const navigate = useNavigate();
  const { data, isLoading } = useGroupsQuery();
  const [join, joinState] = useJoinGroupMutation();
  const [joined, setJoined] = useState<string | null>(null);
  if (isLoading) return <Spinner />;
  if (!data?.length) return <EmptyState icon={<Users />} title={t('common.empty')} />;
  return (
    <>
      <p className="mb-4 text-brand-700">{t('therapy.groupsSubtitle')}</p>
      {joinState.error && <Alert tone="error" className="mb-4">{errorMessage(joinState.error)}</Alert>}
      <div className="grid gap-4 md:grid-cols-2">
        {data.map((g) => (
          <article key={g.id} className="card">
            <div className="mb-2 flex flex-wrap gap-2">
              <Badge>{LANG_LABEL[g.language] ?? g.language}</Badge>
              <Badge tone="accent">{g.mode === 'ONLINE' ? t('therapy.online') : t('therapy.inPerson')}</Badge>
              <Badge tone="gray">{g.members}/{g.capacity}</Badge>
            </div>
            <h2 className="text-lg">{g.name}</h2>
            <p className="mt-1 text-sm text-brand-700">{g.description}</p>
            <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-brand-800"><CalendarClock className="h-4 w-4" />{g.schedule}</p>
            <p className="text-sm text-brand-600">{g.therapist.displayName}</p>
            <p className="mt-1 text-sm font-semibold text-brand-800">
              {g.pricePerSession <= 0 ? t('common.free') : groupFree ? `${t('therapy.freeForYou')}` : t('therapy.perSession', { price: g.pricePerSession })}
            </p>
            <Button
              className="mt-4"
              size="sm"
              disabled={joined === g.id || g.members >= g.capacity}
              loading={joinState.isLoading && joinState.originalArgs?.id === g.id}
              onClick={async () => {
                if (!token) return navigate('/login', { state: { from: '/therapy' } });
                try {
                  await join({ id: g.id }).unwrap();
                  setJoined(g.id);
                } catch {
                  /* shown above */
                }
              }}
            >
              {joined === g.id ? '✓' : t('therapy.requestJoin')}
            </Button>
          </article>
        ))}
      </div>
    </>
  );
}

function groupSlotsByDay(slots: Slot[]) {
  const map = new Map<string, Slot[]>();
  for (const s of slots) {
    const day = new Date(s.startsAt).toDateString();
    map.set(day, [...(map.get(day) ?? []), s]);
  }
  return [...map.entries()];
}

export function SlotPicker({ slots, value, onChange }: { slots: Slot[]; value: string | null; onChange: (id: string) => void }) {
  const { t } = useTranslation();
  if (!slots.length) return <p className="text-sm text-brand-600">{t('therapy.noSlots')}</p>;
  return (
    <div className="space-y-4">
      {groupSlotsByDay(slots).map(([day, list]) => (
        <div key={day}>
          <p className="mb-2 text-sm font-semibold text-brand-700">{formatDate(list[0].startsAt)}</p>
          <div className="flex flex-wrap gap-2">
            {list.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onChange(s.id)}
                className={cx(
                  'rounded-lg border px-3 py-2 text-sm font-semibold transition',
                  value === s.id ? 'border-primary bg-lavender-50 text-foreground ring-1 ring-primary' : 'border-brand-100 text-brand-800 hover:border-brand-300',
                )}
              >
                {new Date(s.startsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                <span className="ml-1 text-xs font-normal text-brand-500">{s.mode === 'ONLINE' ? t('therapy.online') : t('therapy.inPerson')}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function TherapistDetailPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const { token } = useSession();
  const location = useLocation();
  const { data: th, isLoading } = useTherapistQuery(id);
  const [slotId, setSlotId] = useState<string | null>(null);
  const [nickname, setNickname] = useState('');
  const [note, setNote] = useState('');
  const [safeContact, setSafeContact] = useState('');
  const [gbv, setGbv] = useState(false);
  const [useFree, setUseFree] = useState(false);
  const { data: help } = useMyHelpQuery(undefined, { skip: !token });
  const freeLeft = help?.therapy.sessionsLeft ?? 0;
  const [book, { isLoading: booking, error }] = useCreateBookingMutation();
  const [result, setResult] = useState<Booking | null>(null);

  if (isLoading) return <Spinner />;
  if (!th) return <div className="container-page py-12"><EmptyState title={t('common.empty')} /></div>;

  if (result) {
    return (
      <div className="container-page max-w-2xl py-12">
        <div className="card mb-6 text-center">
          <ShieldCheck className="mx-auto mb-3 h-10 w-10 text-emerald-600" />
          <h1 className="text-3xl">{t('therapy.bookedTitle')}</h1>
          <p className="mt-2 text-brand-700">{th.displayName} · {formatDate(result.startsAt, true)}</p>
        </div>
        <div className="mt-6 text-center">
          <ButtonLink to={`/my/sessions/${result.id}`}>{t('therapy.manage')}</ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-10">
      <div className="grid gap-8 lg:grid-cols-[1fr_420px]">
        <div>
          <Link to="/therapy" className="text-sm font-semibold text-brand-700 hover:underline">← {t('nav.therapy')}</Link>
          <div className="mt-4 flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-100 font-display text-2xl font-semibold text-brand-700">{th.displayName.slice(0, 1)}</div>
            <div>
              <h1 className="text-3xl">{th.displayName}</h1>
              <Badge tone="green"><ShieldCheck className="h-3 w-3" /> {t('common.verified')}</Badge>
            </div>
          </div>
          <p className="mt-6 whitespace-pre-wrap text-brand-800">{th.bio}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {th.specialties.map((s) => <Badge key={s} tone="brand">{s}</Badge>)}
          </div>
          <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="font-semibold text-brand-600">{t('therapy.language')}</dt><dd>{th.languages.map((l) => LANG_LABEL[l] ?? l).join(', ')}</dd></div>
            <div><dt className="font-semibold text-brand-600">{t('therapy.mode')}</dt><dd>{th.modes.map((m) => (m === 'ONLINE' ? t('therapy.online') : t('therapy.inPerson'))).join(', ')}</dd></div>
            <div><dt className="font-semibold text-brand-600">{t('therapy.price')}</dt><dd>{th.pricePerSession <= 0 ? t('common.free') : t('therapy.perSession', { price: th.pricePerSession })}</dd></div>
            {!!th.donatedSessionsPerMonth && (
              <div><dt className="font-semibold text-brand-600">{t('therapy.donatedSessions')}</dt><dd>{t('therapy.donatedLeft', { n: th.donatedLeftThisMonth })}</dd></div>
            )}
            {th.city && <div><dt className="font-semibold text-brand-600">{t('common.city')}</dt><dd>{th.city}</dd></div>}
          </dl>
        </div>

        {!token ? (
          <div className="card lg:sticky lg:top-24 lg:self-start">
            <h2 className="mb-2 text-xl">{t('therapy.signInToBook')}</h2>
            <p className="mb-5 text-sm text-brand-700">{t('therapy.signInToBookText')}</p>
            <div className="grid gap-2">
              <ButtonLink to="/login?with=code" state={{ from: location.pathname }} icon={<KeyRound className="h-4 w-4" />}>{t('auth.tabCode')}</ButtonLink>
              <ButtonLink to="/login" state={{ from: location.pathname }} variant="secondary">{t('nav.signIn')}</ButtonLink>
              <ButtonLink to="/register" state={{ from: location.pathname }} variant="ghost">{t('nav.signUp')}</ButtonLink>
            </div>
          </div>
        ) : (
        <form
          className="card lg:sticky lg:top-24 lg:self-start"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!slotId) return;
            try {
              const res = await book({
                slotId,
                nickname: nickname.trim(),
                note: note || undefined,
                safeContact: safeContact || undefined,
                gbvConfirmed: gbv,
                useFreeSession: useFree && freeLeft > 0 && th.pricePerSession > 0,
              }).unwrap();
              setResult(res.booking);
            } catch {
              /* shown */
            }
          }}
        >
          <h2 className="mb-4 text-xl">{t('therapy.book')}</h2>
          <p className="label">{t('therapy.chooseTime')}</p>
          <div className="mb-5 max-h-64 overflow-y-auto pr-1">
            <SlotPicker slots={th.slots} value={slotId} onChange={setSlotId} />
          </div>
          <p className="mb-4 flex items-start gap-2 rounded-xl bg-sand p-3 text-sm text-brand-800">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" aria-hidden /> {t('call.bookingNote')}
          </p>
          <TextInput label={t('therapy.nickname')} hint={t('therapy.nicknameHint')} value={nickname} onChange={(e) => setNickname(e.target.value)} minLength={2} maxLength={40} required />
          <TextArea label={t('therapy.note')} rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} optional />
          <TextInput label={t('therapy.safeContact')} value={safeContact} onChange={(e) => setSafeContact(e.target.value)} maxLength={120} />
          {th.pricePerSession > 0 && (
            <div className="mb-4">
              <p className="label">{t('therapy.howPay')}</p>
              <div className="grid gap-2">
                {freeLeft > 0 && (
                  <label className={cx('flex cursor-pointer items-start gap-3 rounded-lg border p-3', useFree ? 'border-brand-400 bg-brand-50' : 'border-brand-100')}>
                    <input type="radio" name="pay" className="mt-1 accent-brand-600" checked={useFree} onChange={() => setUseFree(true)} />
                    <span><span className="block font-semibold text-brand-950">{t('therapy.useFree', { n: freeLeft })}</span><span className="block text-xs text-brand-600">{t('therapy.useFreeHint')}</span></span>
                  </label>
                )}
                <label className={cx('flex cursor-pointer items-start gap-3 rounded-lg border p-3', !useFree ? 'border-brand-400 bg-brand-50' : 'border-brand-100')}>
                  <input type="radio" name="pay" className="mt-1 accent-brand-600" checked={!useFree} onChange={() => setUseFree(false)} />
                  <span><span className="block font-semibold text-brand-950">{t('therapy.payDirect', { price: th.pricePerSession })}</span><span className="block text-xs text-brand-600">{t('therapy.payDirectHint')}</span></span>
                </label>
              </div>
              {freeLeft === 0 && <p className="mt-2 text-xs text-brand-600">{t('therapy.freeHowTo')} <Link to="/support/apply" className="underline">{t('support.apply')}</Link></p>}
            </div>
          )}
          <Checkbox checked={gbv} onChange={setGbv} label={t('therapy.gbvConfirm')} />
          {error && <Alert tone="error" className="mb-3">{errorMessage(error)}</Alert>}
          <Button type="submit" variant="accent" className="mt-2 w-full" loading={booking} disabled={!slotId || !gbv || nickname.trim().length < 2}>
            {t('therapy.confirmBooking')}
          </Button>
        </form>
        )}
      </div>
    </div>
  );
}

/** Old "manage with a booking code" page: bookings now live in the account. */
export function ManageBookingPage() {
  return <Navigate to="/my/sessions" replace />;
}

/** Old /sessions/:id links. */
export function BookingRedirect() {
  const { id = '' } = useParams();
  return <Navigate to={`/my/sessions/${id}`} replace />;
}

export function BookingDetailPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { data: b, isLoading, isError } = useBookingQuery(id, { skip: !id });
  const [cancel, cancelState] = useCancelBookingMutation();
  const [reschedule, rescheduleState] = useRescheduleBookingMutation();
  const therapist = useTherapistQuery(b?.therapist?.id ?? '', { skip: !b?.therapist?.id });
  const [moving, setMoving] = useState(false);
  const [newSlot, setNewSlot] = useState<string | null>(null);

  if (isLoading) return <Spinner />;
  if (isError || !b)
    return (
      <div className="max-w-xl py-8">
        <Alert tone="warning">{t('common.empty')}</Alert>
        <ButtonLink to="/my/sessions" className="mt-4">{t('therapy.manage')}</ButtonLink>
      </div>
    );

  const active = b.status === 'BOOKED';
  return (
    <div className="max-w-2xl">
      <Link to="/my/sessions" className="mb-4 inline-block text-sm font-semibold text-brand-700 hover:underline">← {t('mySpace.sessions')}</Link>
      <PageHeader title={b.therapist?.displayName ?? t('nav.therapy')} subtitle={formatDate(b.startsAt, true)} />
      <div className="card space-y-3">
        <div className="flex flex-wrap gap-2">
          <Badge tone={active ? 'accent' : b.status === 'COMPLETED' ? 'green' : 'gray'}>{b.status}</Badge>
          <Badge><Lock className="h-3 w-3" /> {t('call.secureCall')}</Badge>
          <Badge tone="gray">{b.mode === 'ONLINE' ? t('therapy.online') : t('therapy.inPerson')}</Badge>
        </div>
        {b.therapist?.practiceAddress && <p className="text-sm"><strong>{t('common.address')}:</strong> {b.therapist.practiceAddress}</p>}
        {b.sharedNote && <p className="text-sm text-brand-700">“{b.sharedNote}”</p>}
        {b.cancelReason && <Alert tone="warning">{b.cancelReason}</Alert>}
        {active && (
          <div className="flex flex-wrap gap-2 border-t border-brand-100 pt-4">
            {b.mode === 'ONLINE' && (
              <Button variant="accent" onClick={() => navigate(`/sessions/${b.id}/room`)} icon={<Video className="h-4 w-4" />}>{t('therapy.join')}</Button>
            )}
            <Button variant="secondary" onClick={() => setMoving(true)}>{t('therapy.reschedule')}</Button>
            <Button
              variant="ghost"
              className="!text-sos-600"
              loading={cancelState.isLoading}
              onClick={() => {
                if (confirm(t('therapy.cancelBooking') + '?')) void cancel({ id: b.id });
              }}
            >
              {t('therapy.cancelBooking')}
            </Button>
          </div>
        )}
        {active && b.mode === 'ONLINE' && <p className="text-xs text-brand-500">{t('therapy.joinHint')}</p>}
      </div>
      <Modal open={moving} onClose={() => setMoving(false)} title={t('therapy.reschedule')}>
        <SlotPicker slots={therapist.data?.slots ?? []} value={newSlot} onChange={setNewSlot} />
        {rescheduleState.error && <Alert tone="error" className="mt-3">{errorMessage(rescheduleState.error)}</Alert>}
        <Button
          className="mt-4 w-full"
          disabled={!newSlot}
          loading={rescheduleState.isLoading}
          onClick={async () => {
            if (!newSlot) return;
            try {
              await reschedule({ id: b.id, slotId: newSlot }).unwrap();
              setMoving(false);
            } catch {
              /* shown */
            }
          }}
        >
          {t('common.save')}
        </Button>
      </Modal>
    </div>
  );
}

export function MySessionsPage() {
  const { t } = useTranslation();
  const { data, isLoading } = useMyBookingsQuery();
  return (
    <>
      <div className="mb-5 flex justify-end">
        <ButtonLink to="/therapy" variant="accent" size="sm">{t('therapy.book')}</ButtonLink>
      </div>
      {isLoading ? <Spinner /> : !data?.length ? <EmptyState title={t('common.empty')} /> : (
        <ul className="space-y-3">
          {data.map((b) => (
            <li key={b.id}>
              <Link to={`/my/sessions/${b.id}`} className="card flex flex-wrap items-center justify-between gap-3 transition hover:border-brand-200">
                <div>
                  <p className="font-semibold">{b.therapist?.displayName}</p>
                  <p className="text-sm text-brand-600">{formatDate(b.startsAt, true)} · {t('call.secureCall')}</p>
                </div>
                <Badge tone={b.status === 'BOOKED' ? 'accent' : b.status === 'COMPLETED' ? 'green' : 'gray'}>{b.status}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <MyGroupsPage />
    </>
  );
}

/** One upcoming live group session; Join opens 15 minutes before the start. */
export function GroupSessionRow({ s, to, extra }: { s: GroupSessionInfo; to: string; extra?: React.ReactNode }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const now = Date.now();
  const open = now >= new Date(s.startsAt).getTime() - 15 * 60_000 && now <= new Date(s.endsAt).getTime();
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-sand px-3 py-2 text-sm">
      <CalendarClock className="h-4 w-4 text-brand-500" aria-hidden />
      <span className="flex-1 font-semibold text-brand-900">
        {formatDate(s.startsAt, true)} – {new Date(s.endsAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
      </span>
      {extra}
      <Button size="sm" disabled={!open} title={open ? undefined : t('therapy.joinHint')} onClick={() => navigate(to)} icon={<Video className="h-4 w-4" />}>
        {t('therapy.join')}
      </Button>
    </div>
  );
}

/** Support groups, shown under sessions in My space. */
export function MyGroupsPage() {
  const { t } = useTranslation();
  const { data, isLoading } = useMyGroupsQuery();
  const [leave] = useLeaveGroupMutation();
  return (
    <section className="mt-10">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl">{t('mySpace.groupsTitle')}</h2>
        <ButtonLink to="/therapy" variant="secondary" size="sm">{t('therapy.groups')}</ButtonLink>
      </div>
      {isLoading ? <Spinner /> : !data?.length ? <EmptyState title={t('common.empty')} /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map((m) => (
            <div key={m.id} className="card">
              <div className="mb-2 flex gap-2">
                <Badge tone={m.status === 'APPROVED' ? 'green' : m.status === 'REJECTED' ? 'red' : 'accent'}>{m.status}</Badge>
              </div>
              <h2 className="text-lg">{m.group.name}</h2>
              <p className="text-sm text-brand-700">{m.group.schedule} · {m.group.therapist}</p>
              <p className="text-sm font-semibold text-brand-800">{m.group.pricePerSession <= 0 ? t('common.free') : m.freeAccess ? `${t('therapy.freeForYou')}` : t('therapy.perSession', { price: m.group.pricePerSession })}</p>
              {m.status === 'APPROVED' && m.group.mode === 'ONLINE' && (
                <div className="mt-3 space-y-2">
                  {!m.sessions.length && <p className="text-sm text-brand-600">{t('call.noGroupSessions')}</p>}
                  {m.sessions.map((gs) => <GroupSessionRow key={gs.id} s={gs} to={`/groups/session/${gs.id}`} />)}
                </div>
              )}
              {m.group.meetingDetails && <Alert className="mt-3" title="Meeting details">{m.group.meetingDetails}</Alert>}
              {m.status !== 'REJECTED' && (
                <Button variant="ghost" size="sm" className="mt-3 !text-sos-600" onClick={() => void leave(m.group.id)}>{t('therapy.leave')}</Button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
