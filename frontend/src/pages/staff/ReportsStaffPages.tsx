import {
  AlertTriangle,
  Baby,
  CalendarClock,
  Clock,
  Download,
  Eye,
  Fingerprint,
  Inbox,
  MessageSquare,
  PhoneCall,
  Plus,
  Timer,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { useAdminInstitutionsQuery, useStatsQuery } from '../../api/adminApi';
import { downloadFile, errorMessage } from '../../api/baseApi';
import {
  useAnswerInboxMeetingMutation,
  useAssistedReportsQuery,
  useFollowUpAlertMutation,
  useInboxQuery,
  useOpenInboxReportQuery,
  useProposeInboxMeetingMutation,
  useReadInboxContactMutation,
  useReportAlertsQuery,
  useInboxMessagesQuery,
  useSendInboxFileMutation,
  useSendInstitutionMessageMutation,
  useUpdateInboxStatusMutation,
} from '../../api/reportsApi';
import { REPORT_STATUSES, type InstitutionReportView, type ReportStatus, type StatCell } from '../../api/types';
import { useSession } from '../../app/hooks';
import { ChatBox } from '../../components/ChatBox';
import { MeetingForm, MeetingList } from '../../components/Meetings';
import { StatusBadge, StatusTimeline } from '../../components/StatusTimeline';
import { Alert, Badge, Button, ButtonLink, EmptyState, Modal, PageHeader, SelectInput, Spinner, StatCard, Tabs, TextArea, formatBytes, formatDate } from '../../components/kit';
import { ReportList } from '../report/TrackPages';

function Bars({ title, cells, label }: { title: string; cells: StatCell[]; label?: (k: string) => string }) {
  const max = Math.max(1, ...cells.map((c) => (typeof c.count === 'number' ? c.count : 4)));
  return (
    <div className="card">
      <h2 className="mb-4 text-lg">{title}</h2>
      {!cells.length ? <p className="text-sm text-brand-500">No data yet.</p> : (
        <ul className="space-y-2.5">
          {cells.map((c) => {
            const n = typeof c.count === 'number' ? c.count : 4;
            return (
              <li key={c.key}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="text-brand-800">{label ? label(c.key) : c.key}</span>
                  <span className="font-semibold">{c.count}</span>
                </div>
                <div className="h-2.5 rounded-full bg-brand-100">
                  <div className="h-2.5 rounded-full bg-brand-600" style={{ width: `${(n / max) * 100}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function StaffDashboardPage() {
  const { t } = useTranslation();
  const { data, isLoading, error } = useStatsQuery();
  if (isLoading) return <Spinner />;
  if (error || !data) return <Alert tone="error">{errorMessage(error)}</Alert>;
  return (
    <>
      <PageHeader title={t('staff.stats')} subtitle="Anonymous, aggregated numbers. Counts below 5 are hidden as “<5” to protect privacy." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Reports sent" value={data.totals.reports} icon={<Inbox />} />
        <StatCard label="Median hours to open" value={data.response.medianHoursToOpen ?? '—'} icon={<Timer />} tone="accent" />
        <StatCard label="Waiting to be opened" value={data.response.waiting} icon={<Clock />} />
        <StatCard label="Accounts" value={data.totals.users} icon={<Users />} tone="accent" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Bars title="Reports by type" cells={data.reportsByType} label={(k) => t(`violence.${k}`)} />
        <Bars title="Reports by region" cells={data.reportsByRegion} />
        <Bars title="Status at institutions" cells={data.recipientsByStatus} label={(k) => t(`status.${k}`)} />
        <Bars title="Reports per month" cells={data.reportsByMonth} />
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Completed therapy sessions" value={data.totals.completedSessions} />
        <StatCard label="People supported by the fund" value={data.totals.peopleSupported} />
        <StatCard label="Published stories" value={data.totals.publishedStories} />
      </div>
    </>
  );
}

export function InboxPage() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<ReportStatus | ''>('');
  const { data, isLoading } = useInboxQuery(status, { pollingInterval: 60_000 });
  return (
    <>
      <PageHeader title={t('staff.inbox')} subtitle="Reports sent to your institution. Opening a report marks it as received and is recorded in the activity log." />
      <Tabs value={status} onChange={setStatus} tabs={[{ value: '' as const, label: t('common.all') }, ...REPORT_STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))]} />
      {isLoading ? <Spinner /> : !data?.length ? <EmptyState icon={<Inbox />} title="No reports." /> : (
        <div className="overflow-hidden rounded-xl border border-brand-100 bg-card">
          <table className="w-full text-sm">
            <thead className="bg-brand-50 text-left text-brand-700">
              <tr>
                <th className="px-4 py-3">Received</th>
                <th className="px-4 py-3">Type</th>
                <th className="hidden px-4 py-3 md:table-cell">Place</th>
                <th className="hidden px-4 py-3 sm:table-cell">Source</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-100">
              {data.map((r) => (
                <tr key={r.id} className={r.openedAt ? '' : 'bg-lavender-50/60 font-semibold'}>
                  <td className="px-4 py-3"><Link to={`/staff/inbox/${r.id}`} className="underline">{formatDate(r.receivedAt, true)}</Link></td>
                  <td className="px-4 py-3">
                    {r.violenceType ? t(`violence.${r.violenceType}`) : '—'}
                    {r.involvesMinor && <Badge tone="red" className="ml-2"><Baby className="h-3 w-3" /> Minor</Badge>}
                  </td>
                  <td className="hidden px-4 py-3 md:table-cell">{[r.city, r.region].filter(Boolean).join(', ') || '—'}</td>
                  <td className="hidden px-4 py-3 sm:table-cell"><Badge tone="gray">{t(`source.${r.source}`)}</Badge></td>
                  <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/**
 * The survivor's safe-contact card. Not loaded with the report: it is fetched
 * only when a focal person asks, and each view is written to the audit log.
 */
function InboxContactCard({ r }: { r: InstitutionReportView }) {
  const { t } = useTranslation();
  const [read, { data, isLoading, error, reset }] = useReadInboxContactMutation();
  const shown = data && r.hasContactCard ? data : null;
  return (
    <section className="card">
      <h2 className="mb-2 flex items-center gap-2 text-lg"><PhoneCall className="h-5 w-5" /> Safe contact</h2>
      {!r.hasContactCard ? (
        <p className="text-sm text-brand-600">The survivor has not shared a contact card with you, or took it back. Use messages here, or propose a meeting.</p>
      ) : !shown ? (
        <>
          <p className="mb-3 text-sm text-brand-700">Shared {formatDate(r.contactSharedAt, true)}. Opening it is recorded in the activity log. Open it only when you are about to call.</p>
          {error && <Alert tone="error" className="mb-3">{errorMessage(error)}</Alert>}
          <Button size="sm" variant="secondary" icon={<Eye className="h-4 w-4" />} loading={isLoading} onClick={() => void read(r.id)}>Show contact card</Button>
        </>
      ) : (
        <div className="text-sm">
          <dl className="space-y-2">
            <div><dt className="font-semibold text-brand-600">Phone</dt><dd className="text-lg font-semibold">{shown.phone} <span className="text-sm font-normal text-brand-700">· {t(`track.modes.${shown.mode}`)}</span></dd></div>
            {shown.safeTimes && <div><dt className="font-semibold text-brand-600">Safe times to call</dt><dd>{shown.safeTimes}</dd></div>}
            {shown.codeWord && <div><dt className="font-semibold text-brand-600">Say this code word first</dt><dd className="font-mono font-semibold">{shown.codeWord}</dd></div>}
            {shown.ifSomeoneElseAnswers && <div><dt className="font-semibold text-brand-600">If someone else answers, say</dt><dd>{shown.ifSomeoneElseAnswers}</dd></div>}
          </dl>
          <Alert tone="warning" className="mt-3">Never leave a voicemail or say why you are calling to anyone else.</Alert>
          <Button size="sm" variant="ghost" className="mt-2" onClick={reset}>Hide</Button>
        </div>
      )}
    </section>
  );
}

function InboxMeetings({ r }: { r: InstitutionReportView }) {
  const [showForm, setShowForm] = useState(false);
  const [propose, proposeState] = useProposeInboxMeetingMutation();
  const [answer, answerState] = useAnswerInboxMeetingMutation();
  return (
    <section className="card">
      <h2 className="mb-1 flex items-center gap-2 text-lg"><CalendarClock className="h-5 w-5" /> Meetings and calls</h2>
      <p className="mb-3 text-sm text-brand-600">Nothing is fixed until the survivor accepts. Keep places discreet.</p>
      <MeetingList
        meetings={r.meetings}
        me="INSTITUTION"
        otherName="The survivor"
        busy={answerState.isLoading}
        onAction={(meetingId, action) => void answer({ id: r.id, meetingId, action })}
      />
      {answerState.error && <Alert tone="error" className="mt-2">{errorMessage(answerState.error)}</Alert>}
      <div className="mt-3">
        {showForm ? (
          <MeetingForm
            submitLabel="Propose"
            loading={proposeState.isLoading}
            error={proposeState.error ? errorMessage(proposeState.error) : null}
            onSubmit={async (proposal) => {
              try {
                await propose({ id: r.id, proposal }).unwrap();
                setShowForm(false);
                return true;
              } catch {
                return false;
              }
            }}
          />
        ) : (
          <Button size="sm" variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setShowForm(true)}>Propose a meeting or call</Button>
        )}
      </div>
    </section>
  );
}

/** Live chat on the focal person's side. Checks for new messages every few seconds. */
function InboxChat({ id }: { id: string }) {
  const { data = [] } = useInboxMessagesQuery(id, { pollingInterval: 5000, skipPollingIfUnfocused: true });
  const [send, sendState] = useSendInstitutionMessageMutation();
  const [sendFile, fileState] = useSendInboxFileMutation();
  const err = sendState.error ?? fileState.error;
  return (
    <ChatBox
      className="h-[480px]"
      messages={data}
      mine="INSTITUTION"
      otherName="the survivor"
      sending={sendState.isLoading || fileState.isLoading}
      error={err ? errorMessage(err) : null}
      fileUrl={(m) => `/institution/reports/${id}/messages/${m.id}/file`}
      onSend={async (body) => {
        try {
          await send({ id, body }).unwrap();
          return true;
        } catch {
          return false;
        }
      }}
      onFile={async (file, caption) => {
        try {
          await sendFile({ id, file, caption }).unwrap();
          return true;
        } catch {
          return false;
        }
      }}
    />
  );
}

export function InboxDetailPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const { token } = useSession();
  const { data: r, isLoading, error } = useOpenInboxReportQuery(id);
  const [updateStatus, statusState] = useUpdateInboxStatusMutation();
  const [newStatus, setNewStatus] = useState<ReportStatus>('IN_PROGRESS');
  const [note, setNote] = useState('');
  if (isLoading) return <Spinner />;
  if (error || !r) return <Alert tone="error">{errorMessage(error)}</Alert>;
  const hidden = <span className="text-brand-400 italic">Not shared by the survivor</span>;
  return (
    <>
      <Link to="/staff/inbox" className="text-sm font-semibold text-brand-700 hover:underline">← {t('staff.inbox')}</Link>
      <PageHeader
        title={r.violenceType ? t(`violence.${r.violenceType}`) : 'Report'}
        subtitle={`Received ${formatDate(r.receivedAt, true)}`}
        actions={<><Badge tone="gray">{t(`source.${r.source}`)}</Badge><StatusBadge status={r.status} /></>}
      />
      {r.involvesMinor && (
        <Alert tone="warning" className="mb-6" title="This report involves a child.">Follow your institution's child-protection and mandatory reporting procedures.</Alert>
      )}
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="card">
            <h2 className="mb-4 text-lg">Report</h2>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div><dt className="font-semibold text-brand-600">Date of incident</dt><dd>{r.incidentDate ?? '—'}</dd></div>
              <div><dt className="font-semibold text-brand-600">Place</dt><dd>{[r.city, r.region].filter(Boolean).join(', ') || '—'}</dd></div>
              <div className="sm:col-span-2"><dt className="font-semibold text-brand-600">What happened</dt><dd className="mt-1 whitespace-pre-wrap">{r.share.description ? r.description : hidden}</dd></div>
              <div className="sm:col-span-2"><dt className="font-semibold text-brand-600">Location details</dt><dd>{r.share.location ? r.locationDetail || '—' : hidden}</dd></div>
              <div className="sm:col-span-2"><dt className="font-semibold text-brand-600">About the person responsible</dt><dd className="whitespace-pre-wrap">{r.share.perpetrator ? r.perpetratorDetails || '—' : hidden}</dd></div>
              <div><dt className="font-semibold text-brand-600">Contact</dt><dd>{r.share.contact ? r.contactInfo || '—' : hidden}</dd></div>
              <div><dt className="font-semibold text-brand-600">Consent given</dt><dd>{formatDate(r.consentAt, true)}</dd></div>
              {r.consentStatement && <div className="sm:col-span-2"><dt className="font-semibold text-brand-600">Recorded consent (assisted report)</dt><dd>{r.consentStatement}</dd></div>}
            </dl>
            {r.share.evidence && !!r.evidence.length && (
              <>
                <h3 className="mt-6 mb-2 font-semibold">Evidence</h3>
                <ul className="divide-y divide-brand-100 rounded-xl border border-brand-100 text-sm">
                  {r.evidence.map((f) => (
                    <li key={f.id} className="flex flex-wrap items-center gap-3 p-3">
                      <button className="inline-flex items-center gap-1.5 font-semibold underline" onClick={() => void downloadFile(`/institution/reports/${r.id}/evidence/${f.id}`, { Authorization: `Bearer ${token}` }, f.originalName)}>
                        <Download className="h-4 w-4" /> {f.originalName}
                      </button>
                      <span className="text-brand-500">{formatBytes(f.size)} · {formatDate(f.createdAt, true)}</span>
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] break-all text-brand-500" title="SHA-256 taken at upload. Recompute it on the downloaded file to confirm it was not changed."><Fingerprint className="h-3 w-3 shrink-0" />{f.sha256}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
          <section className="card !p-0 overflow-hidden">
            <h2 className="flex items-center gap-2 border-b border-brand-100 px-5 py-4 text-lg"><MessageSquare className="h-5 w-5" /> Secure chat with the survivor</h2>
            <InboxChat id={r.id} />
          </section>
        </div>
        <aside className="space-y-6">
          <section className="card">
            <h2 className="mb-3 text-lg">Update status</h2>
            <SelectInput label="New status" value={newStatus} onChange={(e) => setNewStatus(e.target.value as ReportStatus)} options={REPORT_STATUSES.filter((s) => s !== 'SUBMITTED').map((s) => ({ value: s, label: t(`status.${s}`) }))} />
            <TextArea label="Note for the survivor" hint={newStatus === 'CLOSED' ? 'Required when closing: explain the outcome.' : 'Next steps, dates. Visible to the survivor.'} rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
            {statusState.error && <Alert tone="error" className="mb-3">{errorMessage(statusState.error)}</Alert>}
            <Button className="w-full" loading={statusState.isLoading} onClick={async () => { try { await updateStatus({ id: r.id, status: newStatus, note: note || undefined }).unwrap(); setNote(''); } catch { /* shown */ } }}>{t('common.save')}</Button>
          </section>
          <InboxContactCard r={r} />
          <InboxMeetings r={r} />
          <section className="card">
            <h2 className="mb-3 text-lg">Timeline</h2>
            <StatusTimeline status={r.status} events={r.events} />
          </section>
        </aside>
      </div>
    </>
  );
}

export function AssistedListPage() {
  const { t } = useTranslation();
  const { data, isLoading } = useAssistedReportsQuery();
  return (
    <>
      <PageHeader title={t('staff.assisted')} subtitle="Reports you registered in person for survivors who cannot use the site. Keep her informed of updates." actions={<ButtonLink to="/staff/assisted/new" variant="accent" icon={<Plus className="h-4 w-4" />}>New assisted report</ButtonLink>} />
      {isLoading ? <Spinner /> : !data?.length ? <EmptyState title="No assisted reports yet." /> : <ReportList reports={data} base="/staff/assisted" />}
    </>
  );
}

export function AlertsPage() {
  const { data, isLoading } = useReportAlertsQuery();
  const [followUp, state] = useFollowUpAlertMutation();
  const [active, setActive] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const institutions = useAdminInstitutionsQuery({});
  return (
    <>
      <PageHeader title="Late responses" subtitle="Reports an institution has not opened within its agreed time. You see only the institution and timing — never the report." />
      {isLoading ? <Spinner /> : !data?.length ? <EmptyState icon={<AlertTriangle />} title="No late reports. Every institution is responding on time." /> : (
        <div className="space-y-3">
          {data.map((a) => (
            <div key={a.id} className="card flex flex-wrap items-center gap-4">
              <div className="flex-1">
                <p className="font-semibold">{a.institution.name}</p>
                <p className="text-sm text-brand-600">Sent {formatDate(a.sentAt, true)} · waiting <strong>{a.daysWaiting} days</strong> (agreed: {a.responseTimeDays})</p>
                <p className="text-sm text-brand-700">{a.institution.phone && <a className="underline" href={`tel:${a.institution.phone}`}>{a.institution.phone}</a>} {a.institution.email}</p>
                {a.followedUpAt && <p className="mt-1 text-sm text-emerald-700">Followed up {formatDate(a.followedUpAt, true)}: {a.followUpNote}</p>}
              </div>
              <Button variant="secondary" onClick={() => { setActive(a.id); setNote(''); }}>Record follow-up</Button>
            </div>
          ))}
        </div>
      )}
      {institutions.data && <p className="mt-6 text-sm text-brand-500">{institutions.data.items.filter((i) => i.acceptsReports).length} institutions receive reports online.</p>}
      <Modal open={!!active} onClose={() => setActive(null)} title="Record follow-up">
        <TextArea label="What did you do?" hint="e.g. Called the focal person, who will open it today." rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        {state.error && <Alert tone="error" className="mb-3">{errorMessage(state.error)}</Alert>}
        <Button loading={state.isLoading} disabled={note.trim().length < 3} onClick={async () => { if (active) { await followUp({ id: active, note }); setActive(null); } }}>{'Save'}</Button>
      </Modal>
    </>
  );
}
