import {
  Building2,
  CalendarClock,
  Fingerprint,
  KeyRound,
  Mail,
  MessageSquare,
  Paperclip,
  Pencil,
  Phone,
  PhoneCall,
  Plus,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useParams } from 'react-router-dom';
import { downloadFile, errorMessage } from '../../api/baseApi';
import { useSuggestInstitutionsQuery } from '../../api/publicApi';
import {
  useAddRecipientsMutation,
  useAnswerMeetingMutation,
  useMyReportsQuery,
  useProposeMeetingMutation,
  useReportQuery,
  useShareContactMutation,
  useWithdrawContactMutation,
} from '../../api/reportsApi';
import type { ContactCard, ContactMode, ReportSummary, ReportView, ShareSettings, ViolenceType } from '../../api/types';
import { useSession } from '../../app/hooks';
import { InstitutionDetailsButton } from '../../components/InstitutionProfile';
import { MeetingForm, MeetingList } from '../../components/Meetings';
import { StatusBadge, StatusTimeline } from '../../components/StatusTimeline';
import { SurvivorChat } from '../account/MessagesPage';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Checkbox,
  EmptyState,
  Modal,
  PageHeader,
  SelectInput,
  Spinner,
  TextInput,
  cx,
  formatBytes,
  formatDate,
} from '../../components/kit';

type Recipient = ReportView['recipients'][number];

/** Old "follow a report" link: sent reports now live in the account. */
export function TrackPage() {
  const { token } = useSession();
  return <Navigate to={token ? '/my/reports' : '/login?with=code'} replace />;
}

const MODES: ContactMode[] = ['CALL_OR_TEXT', 'CALL', 'TEXT'];
const EMPTY_CARD: ContactCard = { phone: '', mode: 'CALL_OR_TEXT', safeTimes: '', codeWord: '', ifSomeoneElseAnswers: '' };

/** The survivor's safe-contact card for one institution: share, change or take back. */
function ContactSection({ report, rec }: { report: ReportView; rec: Recipient }) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [card, setCard] = useState<ContactCard>(rec.contactCard ?? EMPTY_CARD);
  const [share, shareState] = useShareContactMutation();
  const [withdraw, withdrawState] = useWithdrawContactMutation();
  const set = (patch: Partial<ContactCard>) => setCard((c) => ({ ...c, ...patch }));
  const name = rec.institution.name;

  return (
    <div>
      <h3 className="mb-2 flex items-center gap-2 text-base font-semibold"><PhoneCall className="h-4 w-4" /> {t('track.contactTitle')}</h3>
      {rec.contactCard && !editing ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 text-sm">
          <p className="mb-2 text-xs font-semibold text-emerald-800">{t('track.contactShared', { name, date: formatDate(rec.contactSharedAt, true) })}</p>
          <dl className="grid gap-1.5">
            <div className="flex gap-2"><dt className="font-semibold">{t('track.phone')}:</dt><dd>{rec.contactCard.phone} · {t(`track.modes.${rec.contactCard.mode}`)}</dd></div>
            {rec.contactCard.safeTimes && <div className="flex gap-2"><dt className="font-semibold">{t('track.safeTimes')}:</dt><dd>{rec.contactCard.safeTimes}</dd></div>}
            {rec.contactCard.codeWord && <div className="flex gap-2"><dt className="font-semibold">{t('track.codeWord')}:</dt><dd>{rec.contactCard.codeWord}</dd></div>}
            {rec.contactCard.ifSomeoneElseAnswers && <div><dt className="font-semibold">{t('track.ifSomeoneElse')}</dt><dd>{rec.contactCard.ifSomeoneElseAnswers}</dd></div>}
          </dl>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" icon={<Pencil className="h-4 w-4" />} onClick={() => { setCard(rec.contactCard ?? EMPTY_CARD); setEditing(true); }}>
              {t('track.contactEdit')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="!text-sos-600"
              loading={withdrawState.isLoading}
              onClick={() => {
                if (confirm(t('track.contactWithdrawConfirm'))) void withdraw({ id: report.id, recipientId: rec.id });
              }}
            >
              {t('track.contactWithdraw')}
            </Button>
          </div>
        </div>
      ) : !editing ? (
        <>
          <p className="mb-3 text-sm text-brand-700">{t('track.contactIntro', { name })}</p>
          <Button size="sm" variant="secondary" icon={<Phone className="h-4 w-4" />} onClick={() => setEditing(true)}>{t('track.contactShare')}</Button>
        </>
      ) : (
        <form
          className="rounded-xl border border-brand-100 p-4"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await share({ id: report.id, recipientId: rec.id, card }).unwrap();
              setEditing(false);
            } catch {
              /* shown */
            }
          }}
        >
          <p className="mb-4 text-sm text-brand-700">{t('track.contactIntro', { name })}</p>
          <div className="grid gap-x-4 sm:grid-cols-2">
            <TextInput label={t('track.phone')} type="tel" value={card.phone} onChange={(e) => set({ phone: e.target.value })} required maxLength={16} />
            <SelectInput label={t('track.mode')} value={card.mode} onChange={(e) => set({ mode: e.target.value as ContactMode })} options={MODES.map((m) => ({ value: m, label: t(`track.modes.${m}`) }))} />
          </div>
          <TextInput label={t('track.safeTimes')} hint={t('track.safeTimesHint')} value={card.safeTimes ?? ''} onChange={(e) => set({ safeTimes: e.target.value })} maxLength={200} optional />
          <TextInput label={t('track.codeWord')} hint={t('track.codeWordHint')} value={card.codeWord ?? ''} onChange={(e) => set({ codeWord: e.target.value })} maxLength={60} optional autoComplete="off" />
          <TextInput label={t('track.ifSomeoneElse')} hint={t('track.ifSomeoneElseHint')} value={card.ifSomeoneElseAnswers ?? ''} onChange={(e) => set({ ifSomeoneElseAnswers: e.target.value })} maxLength={300} optional />
          {shareState.error && <Alert tone="error" className="mb-3">{errorMessage(shareState.error)}</Alert>}
          <div className="flex gap-2">
            <Button type="submit" size="sm" loading={shareState.isLoading}>{t('common.save')}</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>{t('common.cancel')}</Button>
          </div>
        </form>
      )}
    </div>
  );
}

function MeetingsSection({ report, rec }: { report: ReportView; rec: Recipient }) {
  const { t } = useTranslation();
  const [showForm, setShowForm] = useState(false);
  const [propose, proposeState] = useProposeMeetingMutation();
  const [answer, answerState] = useAnswerMeetingMutation();
  const waitingOnMe = rec.meetings.some((m) => m.status === 'PROPOSED' && m.proposedBy === 'INSTITUTION');
  return (
    <div>
      <h3 className="mb-1 flex items-center gap-2 text-base font-semibold"><CalendarClock className="h-4 w-4" /> {t('track.meetingsTitle')}</h3>
      <p className="mb-3 text-sm text-brand-700">{t('track.meetingsIntro')}</p>
      <MeetingList
        meetings={rec.meetings}
        me="SURVIVOR"
        otherName={rec.institution.name}
        officeAddress={rec.institution.address}
        busy={answerState.isLoading}
        onAction={(meetingId, action) => void answer({ id: report.id, recipientId: rec.id, meetingId, action })}
      />
      {answerState.error && <Alert tone="error" className="mt-2">{errorMessage(answerState.error)}</Alert>}
      <div className="mt-3">
        {showForm ? (
          <MeetingForm
            officeAddress={rec.institution.address}
            submitLabel={t('track.proposeMeeting')}
            loading={proposeState.isLoading}
            error={proposeState.error ? errorMessage(proposeState.error) : null}
            onSubmit={async (proposal) => {
              try {
                await propose({ id: report.id, recipientId: rec.id, proposal }).unwrap();
                setShowForm(false);
                return true;
              } catch {
                return false;
              }
            }}
          />
        ) : (
          <Button size="sm" variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setShowForm(true)}>
            {waitingOnMe ? t('track.suggestOther') : t('track.proposeMeeting')}
          </Button>
        )}
      </div>
    </div>
  );
}

function RecipientPanel({ report, rec }: { report: ReportView; rec: Recipient }) {
  const { t } = useTranslation();
  const i = rec.institution;
  return (
    <section className="card">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-widest text-brand-500 uppercase">{t('track.handledBy')}</p>
          <h2 className="flex items-center gap-2 text-xl"><Building2 className="h-5 w-5 text-brand-500" /> {i.name}</h2>
          <div className="mt-1 flex flex-wrap gap-x-4 text-sm text-brand-700">
            {i.phone && <a href={`tel:${i.phone}`} className="inline-flex items-center gap-1 hover:underline"><Phone className="h-3.5 w-3.5" />{i.phone}</a>}
            {i.email && <a href={`mailto:${i.email}`} className="inline-flex items-center gap-1 hover:underline"><Mail className="h-3.5 w-3.5" />{i.email}</a>}
            {i.workingHours && <span>{i.workingHours}</span>}
          </div>
        </div>
        <StatusBadge status={rec.status} />
      </div>
      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <h3 className="mb-3 text-base font-semibold">{t('track.timeline')}</h3>
          <StatusTimeline status={rec.status} events={rec.events} />
        </div>
        <div>
          <h3 className="mb-3 flex items-center justify-between gap-2 text-base font-semibold">
            <span className="flex items-center gap-2"><MessageSquare className="h-4 w-4" /> {t('track.messages')}</span>
            <Link to={`/my/messages/${report.id}/${rec.id}`} className="text-sm font-semibold text-brand-600 underline">{t('chat.openInMessages')}</Link>
          </h3>
          <div className="overflow-hidden rounded-xl border border-brand-100">
            <SurvivorChat reportId={report.id} recipientId={rec.id} otherName={i.name} className="h-[420px]" />
          </div>
        </div>
        <ContactSection report={report} rec={rec} />
        <MeetingsSection report={report} rec={rec} />
      </div>
    </section>
  );
}

function AddInstitution({ report }: { report: ReportView }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [share, setShare] = useState<ShareSettings>({ description: true, location: true, perpetrator: false, evidence: false, contact: false });
  const [consent, setConsent] = useState(false);
  const { data } = useSuggestInstitutionsQuery(
    { violenceType: (report.violenceType ?? 'OTHER') as ViolenceType, region: report.region ?? undefined, city: report.city ?? undefined },
    { skip: !open },
  );
  const [add, { isLoading, error }] = useAddRecipientsMutation();
  const already = new Set(report.recipients.map((r) => r.institution.id));
  return (
    <>
      <Button variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>{t('track.addInstitution')}</Button>
      <Modal open={open} onClose={() => setOpen(false)} title={t('track.addInstitution')}>
        <div className="space-y-2">
          {data?.filter((i) => i.acceptsReports && !already.has(i.id)).map((i) => (
            <label key={i.id} className={cx('flex cursor-pointer items-center gap-3 rounded-xl border-2 p-3', chosen === i.id ? 'border-brand-500 bg-brand-50' : 'border-brand-100')}>
              <input type="radio" name="inst" checked={chosen === i.id} onChange={() => setChosen(i.id)} className="accent-brand-700" />
              <span className="flex-1"><strong>{i.name}</strong> <span className="text-sm text-brand-600">· {i.city}</span></span>
              <InstitutionDetailsButton id={i.id} name={i.name} chosen={chosen === i.id} onChoose={() => setChosen(i.id)} />
            </label>
          ))}
        </div>
        {chosen && (
          <div className="mt-4">
            {(Object.keys(share) as (keyof ShareSettings)[]).map((k) => (
              <Checkbox key={k} checked={share[k]} onChange={(v) => setShare((s) => ({ ...s, [k]: v }))} label={t(`report.share.${k}`)} />
            ))}
            <div className="mt-2 rounded-xl border border-brand-200 p-2">
              <Checkbox checked={consent} onChange={setConsent} label={t('report.consent')} />
            </div>
          </div>
        )}
        {error && <Alert tone="error" className="mt-3">{errorMessage(error)}</Alert>}
        <Button
          className="mt-4 w-full"
          disabled={!chosen || !consent}
          loading={isLoading}
          onClick={async () => {
            if (!chosen) return;
            try {
              await add({ id: report.id, recipients: [{ institutionId: chosen, share }], consent }).unwrap();
              setOpen(false);
            } catch {
              /* shown */
            }
          }}
        >
          {t('report.send')}
        </Button>
      </Modal>
    </>
  );
}

export function ReportDetailPage({ staffView = false }: { staffView?: boolean }) {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const { reportCodes, token } = useSession();
  // A code only opens an anonymous draft started in this tab; sent reports need sign-in.
  const code = reportCodes[id];
  const { data: r, isLoading, isError } = useReportQuery({ id, code }, { skip: !id, pollingInterval: 60_000 });

  if (isLoading) return <Spinner />;
  if (isError || !r)
    return (
      <div className="max-w-xl py-8">
        <Alert tone="warning" title={t('track.title')}>{t('track.subtitle')}</Alert>
        {!token && <ButtonLink to="/login?with=code" className="mt-4" icon={<KeyRound className="h-4 w-4" />}>{t('nav.signIn')}</ButtonLink>}
      </div>
    );

  const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : code ? { 'X-Reference-Code': code } : {};

  return (
    <div>
      {!staffView && (
        <Link to="/my/reports" className="mb-4 inline-block text-sm font-semibold text-brand-700 hover:underline">← {t('mySpace.reports')}</Link>
      )}
      <PageHeader
        eyebrow={r.violenceType ? t(`violence.${r.violenceType}`) : undefined}
        title={r.isDraft ? t('track.draft') : t('track.title')}
        subtitle={r.submittedAt ? formatDate(r.submittedAt, true) : formatDate(r.createdAt, true)}
        actions={
          r.isDraft ? (
            <ButtonLink to={staffView ? `/staff/assisted/new?draft=${r.id}` : `/report?draft=${r.id}`} variant="accent">{t('track.continueDraft')}</ButtonLink>
          ) : (
            <AddInstitution report={r} />
          )
        }
      />
      {r.source === 'ASSISTED' && r.consentStatement && (
        <Alert className="mb-6" title="Recorded consent">{r.consentStatement}</Alert>
      )}
      <div className="space-y-6">
        {r.recipients.map((rec) => (
          <RecipientPanel key={rec.id} report={r} rec={rec} />
        ))}
        <section className="card">
          <h2 className="mb-3 text-lg">{t('report.description')}</h2>
          <p className="whitespace-pre-wrap text-brand-900">{r.description}</p>
          {!!r.evidence.length && (
            <>
              <h3 className="mt-6 mb-1 text-base font-semibold">{t('track.evidence')}</h3>
              <p className="mb-2 text-xs text-brand-600">{t('track.fingerprintHint')}</p>
              <ul className="divide-y divide-brand-100 rounded-xl border border-brand-100 text-sm">
                {r.evidence.map((f) => (
                  <li key={f.id} className="flex flex-wrap items-center gap-3 p-3">
                    <Paperclip className="h-4 w-4 text-brand-500" />
                    <button
                      className="font-semibold text-brand-800 underline"
                      onClick={() => void downloadFile(`/reports/${r.id}/evidence/${f.id}`, authHeaders, f.originalName)}
                    >
                      {f.originalName}
                    </button>
                    <span className="text-brand-500">{formatBytes(f.size)} · {formatDate(f.createdAt, true)}</span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] break-all text-brand-500" title={t('track.fingerprintHint')}>
                      <Fingerprint className="h-3 w-3 shrink-0" /> {f.sha256}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export function MyReportsPage() {
  const { t } = useTranslation();
  const { data, isLoading } = useMyReportsQuery();
  return (
    <>
      <div className="mb-5 flex justify-end">
        <ButtonLink to="/report" variant="accent" size="sm">{t('nav.report')}</ButtonLink>
      </div>
      {isLoading ? <Spinner /> : !data?.length ? <EmptyState title={t('common.empty')} /> : <ReportList reports={data} base="/my/reports" />}
    </>
  );
}

export function ReportList({ reports, base }: { reports: ReportSummary[]; base: string }) {
  const { t } = useTranslation();
  return (
    <ul className="space-y-3">
      {reports.map((r) => (
        <li key={r.id}>
          <Link to={`${base}/${r.id}`} className="card flex flex-wrap items-center justify-between gap-3 transition hover:border-brand-200">
            <div>
              <p className="font-semibold text-brand-950">{r.violenceType ? t(`violence.${r.violenceType}`) : '—'}</p>
              <p className="text-sm text-brand-600">{formatDate(r.submittedAt ?? r.createdAt, true)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {r.isDraft ? (
                <Badge tone="gray">{t('track.draft')}</Badge>
              ) : (
                r.recipients.map((x) => (
                  <span key={x.id} className="inline-flex items-center gap-1.5 text-sm text-brand-700">
                    {x.institutionName} <StatusBadge status={x.status} />
                  </span>
                ))
              )}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
