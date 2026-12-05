import { CalendarPlus, CheckCircle2, FileCheck2, Trash2, Upload, Users, Video } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { errorMessage } from '../../api/baseApi';
import {
  useAddSlotsMutation,
  useApplyTherapistMutation,
  useCompleteBookingMutation,
  useCreateGroupMutation,
  useDecideMembershipMutation,
  useMySlotsQuery,
  useMyTherapistProfileQuery,
  useRemoveSlotMutation,
  useTherapistBookingsQuery,
  useTherapistCancelBookingMutation,
  useTherapistGroupsQuery,
  useScheduleGroupSessionMutation,
  useCancelGroupSessionMutation,
  useUpdateGroupMutation,
  useUpdateTherapistProfileMutation,
  useUploadTherapistDocumentMutation,
  type TherapistApplication,
} from '../../api/therapyApi';
import type { SessionMode, SessionType, TherapistGroup, TherapistProfile } from '../../api/types';
import { GroupSessionRow } from './TherapyPages';
import { useSession } from '../../app/hooks';
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  EmptyState,
  PageHeader,
  SelectInput,
  Spinner,
  Tabs,
  TextArea,
  TextInput,
  formatDate,
} from '../../components/kit';

const LANGS = [
  { code: 'am', label: 'አማርኛ' },
  { code: 'om', label: 'Afaan Oromoo' },
  { code: 'ti', label: 'ትግርኛ' },
  { code: 'en', label: 'English' },
];

function toggle<T>(list: T[], v: T) {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

function ProfileForm({ initial, onSubmit, loading, submitLabel }: { initial?: TherapistProfile; onSubmit: (v: TherapistApplication) => void; loading: boolean; submitLabel: string }) {
  const { t } = useTranslation();
  const [v, setV] = useState<TherapistApplication>({
    displayName: initial?.displayName ?? '',
    bio: initial?.bio ?? '',
    specialties: initial?.specialties ?? [],
    languages: initial?.languages ?? ['am'],
    gender: initial?.gender ?? 'female',
    pricePerSession: initial?.pricePerSession ?? 0,
    offersFreeSessions: initial?.offersFreeSessions ?? true,
    donatedSessionsPerMonth: initial?.donatedSessionsPerMonth ?? 0,
    modes: initial?.modes ?? ['ONLINE'],
    sessionTypes: (['VIDEO', 'VOICE'] as SessionType[]),
    region: initial?.region ?? '',
    city: initial?.city ?? '',
    practiceAddress: initial?.practiceAddress ?? '',
    licenseNumber: initial?.licenseNumber ?? '',
  });
  const [specialtyText, setSpecialtyText] = useState(v.specialties.join(', '));
  const set = (p: Partial<TherapistApplication>) => setV((x) => ({ ...x, ...p }));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          ...v,
          specialties: specialtyText.split(',').map((s) => s.trim()).filter(Boolean),
          region: v.region || undefined,
          city: v.city || undefined,
          practiceAddress: v.practiceAddress || undefined,
        });
      }}
    >
      <div className="grid gap-x-4 sm:grid-cols-2">
        <TextInput label="Display name" value={v.displayName} onChange={(e) => set({ displayName: e.target.value })} required maxLength={80} />
        <TextInput label="License number" value={v.licenseNumber} onChange={(e) => set({ licenseNumber: e.target.value })} required maxLength={60} />
      </div>
      <TextArea label="About you" hint="How you work with survivors. At least 30 characters." rows={5} value={v.bio} onChange={(e) => set({ bio: e.target.value })} required />
      <TextInput label={t('therapy.specialty')} hint="Separate with commas, e.g. Trauma, Anxiety, Children" value={specialtyText} onChange={(e) => setSpecialtyText(e.target.value)} />
      <p className="label">{t('therapy.language')}</p>
      <div className="mb-4 flex flex-wrap gap-2">
        {LANGS.map((l) => <Checkbox key={l.code} checked={v.languages.includes(l.code)} onChange={() => set({ languages: toggle(v.languages, l.code) })} label={l.label} />)}
      </div>
      <div className="grid gap-x-4 sm:grid-cols-3">
        <SelectInput label={t('therapy.gender')} value={v.gender} onChange={(e) => set({ gender: e.target.value })} options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }, { value: 'other', label: 'Other' }]} />
        <TextInput label="Price per session (ETB)" type="number" min={0} value={v.pricePerSession} onChange={(e) => set({ pricePerSession: Number(e.target.value) })} />
        <TextInput
          label="Sessions I donate each month"
          hint="Free for survivors an admin approved. Shown on your profile as ."
          type="number"
          min={0}
          max={100}
          value={v.donatedSessionsPerMonth}
          onChange={(e) => set({ donatedSessionsPerMonth: Number(e.target.value), offersFreeSessions: Number(e.target.value) > 0 })}
        />
      </div>
      <p className="label">{t('therapy.mode')}</p>
      <div className="mb-4 flex flex-wrap gap-2">
        {(['ONLINE', 'IN_PERSON'] as SessionMode[]).map((m) => (
          <Checkbox key={m} checked={v.modes.includes(m)} onChange={() => set({ modes: toggle(v.modes, m) })} label={m === 'ONLINE' ? t('therapy.online') : t('therapy.inPerson')} />
        ))}
      </div>
      <div className="grid gap-x-4 sm:grid-cols-3">
        <TextInput label={t('common.region')} value={v.region ?? ''} onChange={(e) => set({ region: e.target.value })} optional />
        <TextInput label={t('common.city')} value={v.city ?? ''} onChange={(e) => set({ city: e.target.value })} optional />
        <TextInput label="Practice address (in-person only)" value={v.practiceAddress ?? ''} onChange={(e) => set({ practiceAddress: e.target.value })} optional />
      </div>
      <Button type="submit" loading={loading}>{submitLabel}</Button>
    </form>
  );
}

function Documents({ profile }: { profile: TherapistProfile }) {
  const [upload, { isLoading, error }] = useUploadTherapistDocumentMutation();
  const doc = (kind: 'license' | 'id', label: string, has: boolean) => (
    <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-brand-200 p-4 hover:bg-brand-50">
      {has ? <FileCheck2 className="h-6 w-6 text-emerald-600" /> : <Upload className="h-6 w-6 text-brand-500" />}
      <span className="flex-1">
        <span className="block font-semibold">{label}</span>
        <span className="text-sm text-brand-600">{has ? 'Uploaded — click to replace' : 'PDF or photo'}</span>
      </span>
      <input type="file" className="sr-only" accept="application/pdf,image/*" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void upload({ kind, file: f }); }} />
    </label>
  );
  return (
    <div className="space-y-3">
      {doc('license', 'Professional license', !!profile.licenseDocKey)}
      {doc('id', 'Identity document', !!profile.idDocKey)}
      {isLoading && <Spinner />}
      {error && <Alert tone="error">{errorMessage(error)}</Alert>}
      <p className="text-xs text-brand-500">Documents are encrypted and only seen by the therapist manager who verifies you.</p>
    </div>
  );
}

export function TherapistApplyPage() {
  const { t } = useTranslation();
  const { token } = useSession();
  const navigate = useNavigate();
  const existing = useMyTherapistProfileQuery(undefined, { skip: !token });
  const [apply, { isLoading, error }] = useApplyTherapistMutation();
  if (!token) {
    return (
      <div className="container-page max-w-xl py-16">
        <Alert title={t('therapy.becomeTherapist')}>Create an account first, then come back here to apply.</Alert>
        <div className="mt-4 flex gap-2">
          <Button onClick={() => navigate('/register', { state: { from: '/therapy/apply' } })}>{t('nav.signUp')}</Button>
          <Button variant="secondary" onClick={() => navigate('/login', { state: { from: '/therapy/apply' } })}>{t('nav.signIn')}</Button>
        </div>
      </div>
    );
  }
  if (existing.isLoading) return <Spinner />;
  const p = existing.data;
  return (
    <div className="container-page max-w-3xl py-12">
      <PageHeader title={t('therapy.becomeTherapist')} subtitle="Every therapist is checked: we verify your license and identity before your profile is shown." />
      {p ? (
        <div className="space-y-6">
          <Alert tone={p.status === 'APPROVED' ? 'success' : p.status === 'REJECTED' ? 'error' : 'info'} title={`Application status: ${p.status}`}>
            {p.reviewNote ?? (p.status === 'PENDING' ? 'Upload both documents. A therapist manager will review your application.' : null)}
          </Alert>
          <div className="card"><h2 className="mb-4 text-xl">Documents</h2><Documents profile={p} /></div>
          {p.status === 'APPROVED' && <Button onClick={() => navigate('/therapist')}>{t('nav.therapistArea')}</Button>}
        </div>
      ) : (
        <div className="card">
          {error && <Alert tone="error" className="mb-4">{errorMessage(error)}</Alert>}
          <ProfileForm loading={isLoading} submitLabel="Send application" onSubmit={(v) => void apply(v)} />
        </div>
      )}
    </div>
  );
}

function Availability() {
  const { data, isLoading } = useMySlotsQuery();
  const [add, addState] = useAddSlotsMutation();
  const [remove] = useRemoveSlotMutation();
  const [date, setDate] = useState('');
  const [time, setTime] = useState('09:00');
  const [count, setCount] = useState(1);
  const [minutes, setMinutes] = useState(50);
  const [mode, setMode] = useState<SessionMode>('ONLINE');
  return (
    <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
      <form
        className="card self-start"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!date) return;
          const first = new Date(`${date}T${time}`);
          const slots = Array.from({ length: count }, (_, i) => {
            const s = new Date(first.getTime() + i * (minutes + 10) * 60_000);
            return { startsAt: s.toISOString(), endsAt: new Date(s.getTime() + minutes * 60_000).toISOString(), mode };
          });
          try {
            await add({ slots }).unwrap();
          } catch {
            /* shown */
          }
        }}
      >
        <h2 className="mb-4 flex items-center gap-2 text-lg"><CalendarPlus className="h-5 w-5" /> Add times</h2>
        <TextInput label="Date" type="date" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} required />
        <div className="grid grid-cols-2 gap-x-3">
          <TextInput label="First start" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          <TextInput label="Sessions" type="number" min={1} max={12} value={count} onChange={(e) => setCount(Number(e.target.value))} />
          <TextInput label="Minutes each" type="number" min={15} max={240} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
          <SelectInput label="Mode" value={mode} onChange={(e) => setMode(e.target.value as SessionMode)} options={[{ value: 'ONLINE', label: 'Online' }, { value: 'IN_PERSON', label: 'In person' }]} />
        </div>
        {addState.error && <Alert tone="error" className="mb-3">{errorMessage(addState.error)}</Alert>}
        <Button type="submit" loading={addState.isLoading} className="w-full">Add</Button>
        <p className="hint">Sessions are spaced with a 10-minute break.</p>
      </form>
      <div className="card">
        <h2 className="mb-4 text-lg">Upcoming times</h2>
        {isLoading ? <Spinner /> : !data?.length ? <EmptyState title="No times added yet." /> : (
          <ul className="divide-y divide-brand-100">
            {data.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-2.5 text-sm">
                <span className="flex-1">{formatDate(s.startsAt, true)} – {new Date(s.endsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                <Badge tone="gray">{s.mode === 'ONLINE' ? 'Online' : 'In person'}</Badge>
                {s.isBooked ? <Badge tone="accent">Booked</Badge> : (
                  <button className="rounded-lg p-1.5 text-sos-600 hover:bg-sos-50" onClick={() => void remove(s.id)} aria-label="Remove"><Trash2 className="h-4 w-4" /></button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Bookings() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data, isLoading } = useTherapistBookingsQuery();
  const [complete] = useCompleteBookingMutation();
  const [cancel] = useTherapistCancelBookingMutation();
  if (isLoading) return <Spinner />;
  if (!data?.length) return <EmptyState title="No bookings yet." />;
  return (
    <ul className="space-y-3">
      {data.map((b) => (
        <li key={b.id} className="card">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-semibold">{b.nickname} · {formatDate(b.startsAt, true)}</p>
              <p className="text-sm text-brand-600">{t(`therapy.${b.sessionType}`)} · {b.mode === 'ONLINE' ? t('therapy.online') : t('therapy.inPerson')}</p>
              {b.sharedNote && <p className="mt-2 rounded-lg bg-brand-50 p-2 text-sm">“{b.sharedNote}”</p>}
              {b.safeContact && <p className="mt-1 text-sm">Safe contact: {b.safeContact}</p>}
            </div>
            <Badge tone={b.status === 'BOOKED' ? 'accent' : b.status === 'COMPLETED' ? 'green' : 'gray'}>{b.status}</Badge>
          </div>
          {b.status === 'BOOKED' && (
            <div className="mt-3 flex flex-wrap gap-2">
              {b.mode === 'ONLINE' && <Button size="sm" variant="accent" icon={<Video className="h-4 w-4" />} onClick={() => navigate(`/therapist/session/${b.id}`)}>{t('therapy.join')}</Button>}
              <Button size="sm" variant="secondary" icon={<CheckCircle2 className="h-4 w-4" />} onClick={() => void complete(b.id)}>Mark completed</Button>
              <Button size="sm" variant="ghost" className="!text-sos-600" onClick={() => { const reason = prompt('Reason (shown to the client)') ?? undefined; void cancel({ id: b.id, reason }); }}>Cancel</Button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Live sessions of one online group: schedule, host (Join), cancel. */
function GroupSessions({ groupId, sessions }: { groupId: string; sessions: TherapistGroup['sessions'] }) {
  const { t } = useTranslation();
  const [when, setWhen] = useState('');
  const [minutes, setMinutes] = useState(90);
  const [schedule, scheduleState] = useScheduleGroupSessionMutation();
  const [cancel] = useCancelGroupSessionMutation();
  return (
    <div className="mt-4 rounded-xl border border-lavender-200 bg-lavender-50/60 p-4">
      <p className="mb-2 text-sm font-semibold text-lavender-700">{t('call.liveSessions')}</p>
      <div className="space-y-2">
        {!sessions.length && <p className="text-sm text-brand-600">{t('call.noGroupSessions')}</p>}
        {sessions.map((s) => (
          <GroupSessionRow
            key={s.id}
            s={s}
            to={`/therapist/group-session/${s.id}`}
            extra={
              <Button size="sm" variant="ghost" className="!text-sos-600" onClick={() => confirm(t('call.cancelSessionConfirm')) && void cancel({ groupId, sessionId: s.id })}>
                {t('common.cancel')}
              </Button>
            }
          />
        ))}
      </div>
      <form
        className="mt-3 flex flex-wrap items-end gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!when) return;
          try {
            await schedule({ groupId, startsAt: new Date(when).toISOString(), durationMinutes: minutes }).unwrap();
            setWhen('');
          } catch {
            /* shown */
          }
        }}
      >
        <label className="flex-1">
          <span className="label">{t('call.scheduleWhen')}</span>
          <input type="datetime-local" className="input" value={when} onChange={(e) => setWhen(e.target.value)} required />
        </label>
        <label className="w-28">
          <span className="label">{t('call.minutes')}</span>
          <input type="number" min={15} max={240} className="input" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
        </label>
        <Button type="submit" size="sm" loading={scheduleState.isLoading}>{t('call.schedule')}</Button>
      </form>
      {scheduleState.error && <Alert tone="error" className="mt-2">{errorMessage(scheduleState.error)}</Alert>}
    </div>
  );
}

function Groups() {
  const { data, isLoading } = useTherapistGroupsQuery();
  const [create, createState] = useCreateGroupMutation();
  const [update] = useUpdateGroupMutation();
  const [decide] = useDecideMembershipMutation();
  const [form, setForm] = useState({ name: '', description: '', language: 'am', mode: 'ONLINE' as SessionMode, schedule: '', meetingDetails: '', capacity: 8, pricePerSession: 0 });
  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <form className="card self-start" onSubmit={async (e) => { e.preventDefault(); try { await create(form).unwrap(); setForm({ ...form, name: '', description: '', schedule: '', meetingDetails: '' }); } catch { /* shown */ } }}>
        <h2 className="mb-4 flex items-center gap-2 text-lg"><Users className="h-5 w-5" /> New group</h2>
        <TextInput label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <TextArea label="Description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
        <div className="grid grid-cols-2 gap-x-3">
          <SelectInput label="Language" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })} options={LANGS.map((l) => ({ value: l.code, label: l.label }))} />
          <SelectInput label="Mode" value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value as SessionMode })} options={[{ value: 'ONLINE', label: 'Online' }, { value: 'IN_PERSON', label: 'In person' }]} />
        </div>
        <TextInput label="Schedule" placeholder="Every Tuesday, 18:00–19:30" value={form.schedule} onChange={(e) => setForm({ ...form, schedule: e.target.value })} required />
        <TextArea label="Place (in-person groups) or extra details" hint="Only approved members see this. Online groups meet in secure calls on this site." rows={2} value={form.meetingDetails} onChange={(e) => setForm({ ...form, meetingDetails: e.target.value })} />
        <div className="grid grid-cols-2 gap-x-3">
          <TextInput label="Capacity" hint="4–10 works best online." type="number" min={2} max={50} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} />
          <TextInput label="Price per session (ETB)" hint="0 = free. Approved survivors join free." type="number" min={0} value={form.pricePerSession} onChange={(e) => setForm({ ...form, pricePerSession: Number(e.target.value) })} />
        </div>
        {createState.error && <Alert tone="error" className="mb-3">{errorMessage(createState.error)}</Alert>}
        <Button type="submit" loading={createState.isLoading} className="w-full">Create group</Button>
      </form>
      <div className="space-y-4">
        {isLoading ? <Spinner /> : !data?.length ? <EmptyState title="No groups yet." /> : data.map((g) => (
          <div key={g.id} className="card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg">{g.name}</h3>
              <Button size="sm" variant="ghost" onClick={() => void update({ id: g.id, isActive: !g.isActive })}>{g.isActive ? 'Close group' : 'Reopen group'}</Button>
            </div>
            <p className="text-sm text-brand-600">{g.schedule} · {g.members.filter((m) => m.status === 'APPROVED').length}/{g.capacity}</p>
            {g.mode === 'ONLINE' && <GroupSessions groupId={g.id} sessions={g.sessions} />}
            <ul className="mt-3 divide-y divide-brand-100">
              {g.members.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                  <span className="font-semibold">{m.username}</span>
                  <Badge tone={m.status === 'APPROVED' ? 'green' : m.status === 'REQUESTED' ? 'accent' : 'gray'}>{m.status}</Badge>
                  {g.pricePerSession > 0 && <Badge tone={m.freeAccess ? 'brand' : 'gray'}>{m.freeAccess ? 'Free (donation)' : 'Pays'}</Badge>}
                  {m.message && <span className="text-brand-600">“{m.message}”</span>}
                  <span className="ml-auto flex gap-1">
                    {m.status === 'REQUESTED' && <Button size="sm" onClick={() => void decide({ groupId: g.id, membershipId: m.id, action: 'approve' })}>Approve</Button>}
                    {m.status !== 'REJECTED' && <Button size="sm" variant="ghost" onClick={() => void decide({ groupId: g.id, membershipId: m.id, action: m.status === 'APPROVED' ? 'remove' : 'reject' })}>{m.status === 'APPROVED' ? 'Remove' : 'Decline'}</Button>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TherapistDashboard() {
  const { t } = useTranslation();
  const { data: p, isLoading } = useMyTherapistProfileQuery();
  const [update, updateState] = useUpdateTherapistProfileMutation();
  const [tab, setTab] = useState<'bookings' | 'availability' | 'groups' | 'profile'>('bookings');
  if (isLoading) return <Spinner />;
  if (!p) return <div className="container-page py-12"><EmptyState title="No therapist profile." /></div>;
  return (
    <div className="container-page py-10">
      <PageHeader title={t('nav.therapistArea')} subtitle={p.displayName} />
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'bookings', label: 'Sessions' },
        { value: 'availability', label: 'Availability' },
        { value: 'groups', label: t('therapy.groups') },
        { value: 'profile', label: 'Profile' },
      ]} />
      {tab === 'bookings' && <Bookings />}
      {tab === 'availability' && <Availability />}
      {tab === 'groups' && <Groups />}
      {tab === 'profile' && (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="card">
            {updateState.isSuccess && <Alert tone="success" className="mb-4">Saved.</Alert>}
            {updateState.error && <Alert tone="error" className="mb-4">{errorMessage(updateState.error)}</Alert>}
            <ProfileForm initial={p} loading={updateState.isLoading} submitLabel={t('common.save')} onSubmit={(v) => void update(v)} />
          </div>
          <div className="card self-start"><h2 className="mb-4 text-lg">Documents</h2><Documents profile={p} /></div>
        </div>
      )}
    </div>
  );
}
