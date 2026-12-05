import { Ban, Check, Download, Plus, ShieldOff, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useAddBannedWordMutation,
  useAdminEventsQuery,
  useBannedWordsQuery,
  useCommentActionMutation,
  useContentReportsQuery,
  useContributionActionMutation,
  useCreateEventMutation,
  useDonationActionMutation,
  useEventActionMutation,
  useFundTransactionsQuery,
  useModCommentsQuery,
  useModPostsQuery,
  usePostActionMutation,
  useRecordIncomeMutation,
  useRemoveBannedWordMutation,
  useResolveContentReportMutation,
  useSetUserActiveMutation,
  useSocialWorkersQuery,
  useStaffApplicationsQuery,
} from '../../api/adminApi';
import { downloadFile, errorMessage } from '../../api/baseApi';
import { PAYMENT_METHODS, type DonationStatus, type StaffApplication } from '../../api/types';
import { useHasRole, useSession } from '../../app/hooks';
import { LANGUAGES } from '../../i18n';
import { Alert, Badge, Button, EmptyState, Modal, PageHeader, SelectInput, Spinner, Tabs, TextArea, TextInput, formatDate, formatMoney } from '../../components/kit';
import { EventForm } from '../community/EventsPages';
import { ApplicationHelpPanel } from './HelpAdmin';

// ---------------------------------------------------------------- donations

const D_STATUSES: (DonationStatus | '')[] = ['', 'SUBMITTED', 'ASSIGNED', 'VERIFIED', 'NOT_VERIFIED', 'APPROVED', 'PAID', 'REJECTED'];

function ApplicationCard({ a }: { a: StaffApplication }) {
  const { t } = useTranslation();
  const { token, user } = useSession();
  const isOfficer = useHasRole('DONATION_OFFICER');
  const isSocialWorker = useHasRole('SOCIAL_WORKER');
  const sws = useSocialWorkersQuery(undefined, { skip: !isOfficer });
  const [act, state] = useDonationActionMutation();
  const [sw, setSw] = useState('');
  const [note, setNote] = useState('');
  const [amount, setAmount] = useState(String(a.amountApproved ?? a.amountRequested));
  const [method, setMethod] = useState('BANK_TRANSFER');
  const [reference, setReference] = useState('');
  const run = (body: Parameters<typeof act>[0]) => void act(body);
  return (
    <div className="card">
      <div className="flex flex-wrap items-center gap-2">
        {(a.needs ?? ['MONEY']).map((n) => <Badge key={n} tone="lavender">{t(`support.needs.${n}`)}</Badge>)}
        {(a.needs ?? ['MONEY']).includes('MONEY') && <p className="text-lg font-semibold">{t(`support.categories.${a.category}`)} · {formatMoney(a.amountRequested)}</p>}
        <Badge>{a.status.replace('_', ' ')}</Badge>
        {a.institutionVerified ? <Badge tone="green">Report verified by institution</Badge> : a.hasLinkedReport ? <Badge tone="gray">Report linked, not yet verified</Badge> : null}
        {a.approvalsRequired > 1 && <Badge tone="accent">Needs {a.approvalsRequired} approvals ({a.approvals.length} so far)</Badge>}
        <span className="ml-auto text-sm text-brand-500">{a.applicantUsername} · {formatDate(a.createdAt)}</span>
      </div>
      {a.preferredArea && <p className="mt-2 text-sm"><strong>Preferred area:</strong> {a.preferredArea}</p>}
      <p className="mt-3 text-sm whitespace-pre-wrap text-brand-800">{a.reason}</p>
      {a.payeeDetails && <p className="mt-2 text-sm"><strong>Pay to:</strong> {a.payeeDetails}</p>}
      {a.socialWorkerNote && <Alert className="mt-3" title="Social worker's check">{a.socialWorkerNote}</Alert>}
      {a.decisionReason && <p className="mt-2 text-sm text-brand-700">Decision: {a.decisionReason}</p>}
      {!!a.documents.length && (
        <div className="mt-3 flex flex-wrap gap-2">
          {a.documents.map((d) => (
            <Button key={d.id} size="sm" variant="secondary" icon={<Download className="h-4 w-4" />} onClick={() => void downloadFile(`/admin/donations/applications/${a.id}/documents/${d.id}`, { Authorization: `Bearer ${token}` }, d.originalName)}>{d.originalName}</Button>
          ))}
        </div>
      )}
      <ApplicationHelpPanel a={a} />
      {state.error && <Alert tone="error" className="mt-3">{errorMessage(state.error)}</Alert>}
      <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-brand-100 pt-4">
        {isOfficer && ['SUBMITTED', 'ASSIGNED'].includes(a.status) && (
          <>
            <select className="input max-w-xs" value={sw} onChange={(e) => setSw(e.target.value)} aria-label="Social worker">
              <option value="">Assign a social worker…</option>
              {sws.data?.map((s) => <option key={s.id} value={s.id}>{s.username}</option>)}
            </select>
            <Button size="sm" disabled={!sw} loading={state.isLoading} onClick={() => run({ id: a.id, action: 'assign', socialWorkerId: sw })}>Assign</Button>
          </>
        )}
        {isSocialWorker && a.status === 'ASSIGNED' && a.socialWorkerId === user?.id && (
          <div className="w-full">
            <TextArea label="Your check" hint="What you verified and how (call, visit, documents)." rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
            <div className="flex gap-2">
              <Button size="sm" variant="accent" disabled={note.trim().length < 10} onClick={() => run({ id: a.id, action: 'verify', verified: true, note })}>Need confirmed</Button>
              <Button size="sm" variant="secondary" disabled={note.trim().length < 10} onClick={() => run({ id: a.id, action: 'verify', verified: false, note })}>Could not verify</Button>
            </div>
          </div>
        )}
        {isOfficer && a.status === 'VERIFIED' && !a.approvals.some((x) => x.officerId === user?.id) && (
          a.amountRequested > 0 ? (
            <>
              <TextInput label="Amount to approve (ETB)" type="number" min={1} max={a.amountRequested} value={amount} onChange={(e) => setAmount(e.target.value)} />
              <Button size="sm" variant="accent" icon={<Check className="h-4 w-4" />} onClick={() => run({ id: a.id, action: 'approve', amountApproved: Number(amount) })}>Approve</Button>
            </>
          ) : (
            <Button size="sm" variant="accent" icon={<Check className="h-4 w-4" />} onClick={() => run({ id: a.id, action: 'approve', amountApproved: 0 })}>Approve request</Button>
          )
        )}
        {isOfficer && !['APPROVED', 'PAID', 'REJECTED'].includes(a.status) && (
          <>
            <input className="input max-w-xs" placeholder="Reason for rejecting" value={note} onChange={(e) => setNote(e.target.value)} />
            <Button size="sm" variant="ghost" className="!text-sos-600" icon={<X className="h-4 w-4" />} disabled={!note.trim()} onClick={() => run({ id: a.id, action: 'reject', reason: note })}>Reject</Button>
          </>
        )}
        {isOfficer && a.status === 'APPROVED' && a.amountRequested > 0 && (
          <>
            <select className="input max-w-[12rem]" value={method} onChange={(e) => setMethod(e.target.value)} aria-label="Method">
              {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m.replace('_', ' ')}</option>)}
            </select>
            <input className="input max-w-xs" placeholder="Payment reference" value={reference} onChange={(e) => setReference(e.target.value)} />
            <Button size="sm" variant="accent" disabled={reference.trim().length < 2} onClick={() => run({ id: a.id, action: 'pay', method, reference })}>Record payment of {formatMoney(a.amountApproved ?? 0)}</Button>
          </>
        )}
      </div>
    </div>
  );
}

export function DonationsAdminPage() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<DonationStatus | ''>('');
  const { data, isLoading } = useStaffApplicationsQuery(status);
  return (
    <>
      <PageHeader title={t('staff.donations')} subtitle="Social workers see only applications assigned to them. Nobody here sees report content — only whether an institution verified it." />
      <div className="mb-6 max-w-xs">
        <SelectInput label="Status" value={status} onChange={(e) => setStatus(e.target.value as DonationStatus | '')} options={D_STATUSES.map((s) => ({ value: s, label: s ? s.replace('_', ' ') : t('common.all') }))} />
      </div>
      {isLoading ? <Spinner /> : !data?.length ? <EmptyState title="No applications." /> : <div className="space-y-4">{data.map((a) => <ApplicationCard key={a.id} a={a} />)}</div>}
    </>
  );
}

export function FundAdminPage() {
  const { data, isLoading } = useFundTransactionsQuery();
  const [act] = useContributionActionMutation();
  const [record, recState] = useRecordIncomeMutation();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ amount: '', method: 'BANK_TRANSFER', reference: '', donorName: '', purpose: 'GENERAL' });
  return (
    <>
      <PageHeader title="Fund ledger" subtitle="Every amount in and out. Pledges stay pending until you confirm the money arrived." actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>Record income</Button>} />
      {isLoading ? <Spinner /> : !data?.length ? <EmptyState title="No transactions." /> : (
        <div className="overflow-x-auto rounded-xl border border-brand-100 bg-card">
          <table className="w-full text-sm">
            <thead className="bg-brand-50 text-left text-brand-700"><tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Direction</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">For</th><th className="px-4 py-3">Method / ref</th><th className="px-4 py-3">Donor</th><th className="px-4 py-3">Status</th></tr></thead>
            <tbody className="divide-y divide-brand-100">
              {data.map((tx) => (
                <tr key={tx.id}>
                  <td className="px-4 py-3">{formatDate(tx.createdAt, true)}</td>
                  <td className="px-4 py-3"><Badge tone={tx.direction === 'IN' ? 'green' : 'accent'}>{tx.direction}</Badge></td>
                  <td className="px-4 py-3 font-semibold">{formatMoney(tx.amount)}</td>
                  <td className="px-4 py-3">{tx.purpose && tx.purpose !== 'GENERAL' ? tx.purpose.toLowerCase() : 'where most needed'}</td>
                  <td className="px-4 py-3">{tx.method} {tx.reference && <span className="text-brand-500">· {tx.reference}</span>}</td>
                  <td className="px-4 py-3">{tx.direction === 'IN' ? tx.donorName ?? 'Anonymous' : '—'}</td>
                  <td className="px-4 py-3">
                    {tx.status === 'PENDING' ? (
                      <span className="flex gap-1">
                        <Button size="sm" onClick={() => void act({ id: tx.id, action: 'confirm' })}>Confirm</Button>
                        <Button size="sm" variant="ghost" onClick={() => void act({ id: tx.id, action: 'cancel' })}>Cancel</Button>
                      </span>
                    ) : <Badge tone={tx.status === 'CONFIRMED' ? 'green' : 'gray'}>{tx.status}</Badge>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Record income">
        <form onSubmit={async (e) => { e.preventDefault(); try { await record({ purpose: v.purpose, amount: Number(v.amount), method: v.method, reference: v.reference || undefined, donorName: v.donorName || undefined }).unwrap(); setOpen(false); } catch { /* shown */ } }}>
          <TextInput label="Amount (ETB)" type="number" min={1} value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} required />
          <SelectInput label="Method" value={v.method} onChange={(e) => setV({ ...v, method: e.target.value })} options={PAYMENT_METHODS.map((m) => ({ value: m, label: m.replace('_', ' ') }))} />
          <SelectInput label="What is it for?" value={v.purpose} onChange={(e) => setV({ ...v, purpose: e.target.value })} options={['GENERAL', 'THERAPY', 'MEDICAL', 'SHELTER', 'LEGAL', 'TRANSPORT', 'FOOD'].map((p) => ({ value: p, label: p === 'GENERAL' ? 'Where most needed' : p.charAt(0) + p.slice(1).toLowerCase() }))} />
          <TextInput label="Reference" value={v.reference} onChange={(e) => setV({ ...v, reference: e.target.value })} />
          <TextInput label="Donor name (optional)" value={v.donorName} onChange={(e) => setV({ ...v, donorName: e.target.value })} />
          {recState.error && <Alert tone="error" className="mb-3">{errorMessage(recState.error)}</Alert>}
          <Button type="submit" loading={recState.isLoading}>Save</Button>
        </form>
      </Modal>
    </>
  );
}

// ---------------------------------------------------------------- moderation

function Flags({ flags }: { flags: { type: string; detail: string }[] }) {
  if (!flags.length) return <Badge tone="green">No flags</Badge>;
  return (
    <span className="flex flex-wrap gap-1">
      {flags.map((f, i) => <Badge key={i} tone="red">{f.type.replace('_', ' ')}: {f.detail}</Badge>)}
    </span>
  );
}

export function ModerationPage() {
  const [tab, setTab] = useState<'posts' | 'comments' | 'reports' | 'words'>('posts');
  const posts = useModPostsQuery('PENDING', { skip: tab !== 'posts' });
  const comments = useModCommentsQuery('PENDING', { skip: tab !== 'comments' });
  const reports = useContentReportsQuery(undefined, { skip: tab !== 'reports' });
  const words = useBannedWordsQuery(undefined, { skip: tab !== 'words' });
  const [postAct] = usePostActionMutation();
  const [commentAct] = useCommentActionMutation();
  const [resolve] = useResolveContentReportMutation();
  const [addWord] = useAddBannedWordMutation();
  const [removeWord] = useRemoveBannedWordMutation();
  const [setActive] = useSetUserActiveMutation();
  const [note, setNote] = useState<Record<string, string>>({});
  const [word, setWord] = useState('');
  const [lang, setLang] = useState('en');
  return (
    <>
      <PageHeader title="Moderation" subtitle="The AI and word list only flag content. You decide. Remove names, places and phone numbers that could identify anyone." />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'posts', label: 'Stories', count: posts.data?.length }, { value: 'comments', label: 'Held comments', count: comments.data?.length }, { value: 'reports', label: 'Reported', count: reports.data?.length }, { value: 'words', label: 'Banned words' }]} />
      {tab === 'posts' && (posts.isLoading ? <Spinner /> : !posts.data?.length ? <EmptyState title="Nothing waiting." /> : (
        <div className="space-y-4">
          {posts.data.map((p) => (
            <div key={p.id} className="card">
              <div className="mb-2 flex flex-wrap items-center gap-2"><Flags flags={p.flags} /><span className="ml-auto text-xs text-brand-500">{p.authorUsername} {p.anonymous && '(will be shown as anonymous)'} · {formatDate(p.createdAt, true)}</span></div>
              <h3 className="text-lg">{p.title}</h3>
              <p className="mt-2 max-h-60 overflow-y-auto text-sm whitespace-pre-wrap text-brand-800">{p.body}</p>
              <input className="input mt-3" placeholder="Note to the author (required to send back)" value={note[p.id] ?? ''} onChange={(e) => setNote({ ...note, [p.id]: e.target.value })} />
              <div className="mt-2 flex gap-2">
                <Button size="sm" variant="accent" icon={<Check className="h-4 w-4" />} onClick={() => void postAct({ id: p.id, action: 'approve', note: note[p.id] })}>Publish</Button>
                <Button size="sm" variant="secondary" disabled={!note[p.id]?.trim()} onClick={() => void postAct({ id: p.id, action: 'reject', note: note[p.id] })}>Send back</Button>
              </div>
            </div>
          ))}
        </div>
      ))}
      {tab === 'comments' && (comments.isLoading ? <Spinner /> : !comments.data?.length ? <EmptyState title="Nothing waiting." /> : (
        <div className="space-y-3">
          {comments.data.map((c) => (
            <div key={c.id} className="card">
              <div className="mb-2 flex flex-wrap items-center gap-2"><Flags flags={c.flags} /><span className="ml-auto text-xs text-brand-500">{c.authorUsername} · {formatDate(c.createdAt, true)}</span></div>
              <p className="text-sm whitespace-pre-wrap">{c.body}</p>
              <div className="mt-3 flex gap-2">
                <Button size="sm" onClick={() => void commentAct({ id: c.id, action: 'approve' })}>Show</Button>
                <Button size="sm" variant="ghost" className="!text-sos-600" onClick={() => void commentAct({ id: c.id, action: 'remove' })}>Remove</Button>
                <Button size="sm" variant="ghost" icon={<ShieldOff className="h-4 w-4" />} onClick={() => confirm('Block this account from the site?') && void setActive({ id: c.authorId, isActive: false })}>Block account</Button>
              </div>
            </div>
          ))}
        </div>
      ))}
      {tab === 'reports' && (reports.isLoading ? <Spinner /> : !reports.data?.length ? <EmptyState title="No open reports." /> : (
        <div className="space-y-3">
          {reports.data.map((r) => (
            <div key={r.id} className="card">
              <p className="text-sm"><Badge tone="red">{r.targetType}</Badge> <span className="ml-2 text-brand-600">Reason: {r.reason}</span></p>
              <p className="mt-2 max-h-40 overflow-y-auto rounded-lg bg-brand-50 p-3 text-sm whitespace-pre-wrap">{r.content}</p>
              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="ghost" onClick={() => void resolve({ id: r.id, action: 'dismiss' })}>Keep (dismiss)</Button>
                <Button size="sm" variant="danger" onClick={() => void resolve({ id: r.id, action: 'remove' })}>Remove content</Button>
                {r.authorId && <Button size="sm" variant="ghost" icon={<Ban className="h-4 w-4" />} onClick={() => confirm('Block this account from the site?') && void setActive({ id: r.authorId!, isActive: false })}>Block account</Button>}
              </div>
            </div>
          ))}
        </div>
      ))}
      {tab === 'words' && (
        <div className="card max-w-2xl">
          <form className="mb-4 flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); if (word.trim()) { await addWord({ word, language: lang }); setWord(''); } }}>
            <input className="input max-w-xs" placeholder="Word or phrase" value={word} onChange={(e) => setWord(e.target.value)} />
            <select className="input max-w-[10rem]" value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Language">{LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</select>
            <Button type="submit">Add</Button>
          </form>
          {words.isLoading ? <Spinner /> : (
            <div className="flex flex-wrap gap-2">
              {words.data?.map((w) => (
                <span key={w.id} className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-sm">
                  {w.word} <span className="text-xs text-brand-400">{w.language}</span>
                  <button onClick={() => void removeWord(w.id)} aria-label="Remove" className="rounded-full p-0.5 hover:bg-brand-100"><Trash2 className="h-3 w-3" /></button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------- events

export function EventsAdminPage() {
  const [status, setStatus] = useState<'' | 'PENDING' | 'PUBLISHED' | 'CANCELLED' | 'REJECTED'>('');
  const { data, isLoading } = useAdminEventsQuery(status);
  const [create, createState] = useCreateEventMutation();
  const [act] = useEventActionMutation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <PageHeader title="Events" subtitle="Your events publish immediately. Partner submissions wait for your approval." actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>New event</Button>} />
      <Tabs value={status} onChange={setStatus} tabs={[{ value: '', label: 'All' }, { value: 'PENDING', label: 'Waiting approval' }, { value: 'PUBLISHED', label: 'Published' }, { value: 'CANCELLED', label: 'Cancelled' }]} />
      {isLoading ? <Spinner /> : !data?.length ? <EmptyState title="No events." /> : (
        <div className="space-y-3">
          {data.map((e) => (
            <div key={e.id} className="card flex flex-wrap items-center gap-3">
              <div className="flex-1">
                <p className="font-semibold">{e.title} {e.isPartner && <Badge tone="blue">Partner</Badge>}</p>
                <p className="text-sm text-brand-600">{formatDate(e.startsAt, true)} · {e.location ?? 'Online'} · {e.organizer}</p>
              </div>
              <Badge tone={e.status === 'PUBLISHED' ? 'green' : e.status === 'PENDING' ? 'accent' : 'gray'}>{e.status}</Badge>
              {e.status === 'PENDING' && <><Button size="sm" onClick={() => void act({ id: e.id, action: 'approve' })}>Approve</Button><Button size="sm" variant="ghost" onClick={() => void act({ id: e.id, action: 'reject' })}>Reject</Button></>}
              {e.status === 'PUBLISHED' && <Button size="sm" variant="ghost" className="!text-sos-600" onClick={() => confirm('Cancel this event? Registered people will be told.') && void act({ id: e.id, action: 'cancel' })}>Cancel</Button>}
            </div>
          ))}
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="New event" wide>
        <EventForm loading={createState.isLoading} error={createState.error} onSubmit={async (v) => { try { await create(v).unwrap(); setOpen(false); } catch { /* shown */ } }} />
      </Modal>
    </>
  );
}
