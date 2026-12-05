import { Check, Copy, Link2, PauseCircle, PlayCircle, Stethoscope, StopCircle, Ticket, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../api/baseApi';
import {
  useApplicationHelpQuery,
  useApproveOfferMutation,
  useAvailableOffersQuery,
  useGrantTherapyMutation,
  useIssueVoucherMutation,
  useNewOfferLinkMutation,
  useOfferActionMutation,
  useRejectOfferMutation,
  useStaffOffersQuery,
  useVoucherActionMutation,
  type HelpCategory,
  type OfferStatus,
  type StaffOffer,
} from '../../api/helpApi';
import type { StaffApplication } from '../../api/types';
import { useHasRole } from '../../app/hooks';
import { Alert, Badge, Button, Checkbox, EmptyState, Modal, PageHeader, Spinner, Tabs, TextInput, formatDate } from '../../components/kit';

const OFFER_TONE: Record<OfferStatus, 'accent' | 'green' | 'red' | 'gray'> = {
  PENDING: 'accent',
  APPROVED: 'green',
  REJECTED: 'red',
  PAUSED: 'gray',
  ENDED: 'gray',
};

/** The organisation's private link, shown once after approval or a new link. */
function LinkModal({ token, onClose }: { token: string | null; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const url = token ? `${window.location.origin}/provider/${token}` : '';
  return (
    <Modal open={!!token} onClose={onClose} title="Private link for the organisation">
      <p className="mb-3 text-sm text-brand-800">
        Send this link to the organisation's contact person (SMS or email). With it they confirm vouchers and can pause their offer —
        no account needed. <strong>It is shown only now.</strong> If it is lost or shared, create a new one: the old one stops working.
      </p>
      <div className="flex gap-2">
        <input className="input font-mono text-sm" readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Link" />
        <Button
          variant="secondary"
          icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          onClick={() => {
            void navigator.clipboard?.writeText(url);
            setCopied(true);
          }}
        >
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
    </Modal>
  );
}

function OfferCard({ o, onLink }: { o: StaffOffer; onLink: (token: string) => void }) {
  const { t } = useTranslation();
  const isOfficer = useHasRole('DONATION_OFFICER');
  const [note, setNote] = useState('');
  const [approve, aState] = useApproveOfferMutation();
  const [reject, rState] = useRejectOfferMutation();
  const [act, actState] = useOfferActionMutation();
  const [newLink, linkState] = useNewOfferLinkMutation();
  const error = aState.error ?? rState.error ?? actState.error ?? linkState.error;
  return (
    <div className="card">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="lavender">{t(`offer.categories.${o.category}`)}</Badge>
        <Badge tone={OFFER_TONE[o.status]}>{o.status}</Badge>
        {o.expired && <Badge tone="gray">Expired</Badge>}
        <span className="ml-auto text-sm text-brand-600">{formatDate(o.createdAt)}</span>
      </div>
      <h3 className="mt-2 text-lg">{o.title}</h3>
      <p className="text-sm font-semibold text-brand-800">{o.orgName} · {t(`offer.orgTypes.${o.orgType}`)}</p>
      {o.description && <p className="mt-2 text-sm text-brand-800">{o.description}</p>}
      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div><dt className="font-semibold text-brand-600">Amount</dt><dd>{o.quantity} {o.period === 'MONTH' ? 'per month' : 'in total'}{o.validUntil ? ` · until ${formatDate(o.validUntil)}` : ''}</dd></div>
        <div><dt className="font-semibold text-brand-600">Where</dt><dd>{[o.address, o.city, o.region].filter(Boolean).join(', ') || '—'}</dd></div>
        <div><dt className="font-semibold text-brand-600">Contact (staff only)</dt><dd>{o.contactName} · <a className="underline" href={`tel:${o.contactPhone}`}>{o.contactPhone}</a>{o.contactEmail ? ` · ${o.contactEmail}` : ''}</dd></div>
        {o.status !== 'PENDING' && <div><dt className="font-semibold text-brand-600">Used</dt><dd>{o.issued} given · {o.used} used · {o.remaining} left</dd></div>}
      </dl>
      {o.reviewNote && <p className="mt-2 text-sm text-brand-700">Note: {o.reviewNote}</p>}
      {error && <Alert tone="error" className="mt-3">{errorMessage(error)}</Alert>}
      {isOfficer && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-brand-100 pt-4">
          {o.status === 'PENDING' && (
            <>
              <Alert tone="warning" className="w-full">Before approving, call the contact person and check the organisation is real — especially shelters.</Alert>
              <input className="input max-w-sm" placeholder="Note (required to reject)" value={note} onChange={(e) => setNote(e.target.value)} />
              <Button size="sm" icon={<Check className="h-4 w-4" />} loading={aState.isLoading} onClick={async () => { try { onLink((await approve({ id: o.id, note: note || undefined }).unwrap()).token); } catch { /* shown */ } }}>Approve</Button>
              <Button size="sm" variant="ghost" className="!text-sos-600" icon={<X className="h-4 w-4" />} disabled={!note.trim()} onClick={() => void reject({ id: o.id, note })}>Reject</Button>
            </>
          )}
          {o.status === 'APPROVED' && <Button size="sm" variant="secondary" icon={<PauseCircle className="h-4 w-4" />} onClick={() => void act({ id: o.id, action: 'pause' })}>Pause</Button>}
          {o.status === 'PAUSED' && <Button size="sm" variant="secondary" icon={<PlayCircle className="h-4 w-4" />} onClick={() => void act({ id: o.id, action: 'resume' })}>Resume</Button>}
          {(o.status === 'APPROVED' || o.status === 'PAUSED') && (
            <>
              <Button size="sm" variant="secondary" icon={<Link2 className="h-4 w-4" />} loading={linkState.isLoading} onClick={async () => { if (!confirm('Create a new link? The old one will stop working.')) return; try { onLink((await newLink(o.id).unwrap()).token); } catch { /* shown */ } }}>New private link</Button>
              <Button size="sm" variant="ghost" className="!text-sos-600" icon={<StopCircle className="h-4 w-4" />} onClick={() => confirm('End this offer for good?') && void act({ id: o.id, action: 'end' })}>End</Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** Staff: donated services offered by organisations. */
export function OffersAdminPage() {
  const [status, setStatus] = useState<OfferStatus | ''>('PENDING');
  const { data, isLoading } = useStaffOffersQuery(status);
  const [link, setLink] = useState<string | null>(null);
  return (
    <>
      <PageHeader
        title="Offers of help"
        subtitle="Hospitals, shelters, lawyers, therapists and others offer donated services through the public form. Check each one before it goes live."
      />
      <Tabs
        value={status}
        onChange={setStatus}
        tabs={[
          { value: 'PENDING', label: 'To check' },
          { value: 'APPROVED', label: 'Live' },
          { value: 'PAUSED', label: 'Paused' },
          { value: 'REJECTED', label: 'Rejected' },
          { value: 'ENDED', label: 'Ended' },
          { value: '', label: 'All' },
        ]}
      />
      {isLoading ? <Spinner /> : !data?.length ? <EmptyState title="No offers here." /> : (
        <div className="grid gap-4 lg:grid-cols-2">{data.map((o) => <OfferCard key={o.id} o={o} onLink={setLink} />)}</div>
      )}
      <LinkModal token={link} onClose={() => setLink(null)} />
    </>
  );
}

const NEED_TO_CATEGORY: Record<string, HelpCategory> = { THERAPY: 'THERAPY', MEDICAL: 'MEDICAL', SHELTER: 'SHELTER', LEGAL: 'LEGAL' };

/** On a help request: give free therapy and vouchers for donated services. */
export function ApplicationHelpPanel({ a }: { a: StaffApplication }) {
  const { t } = useTranslation();
  const isOfficer = useHasRole('DONATION_OFFICER');
  const { data } = useApplicationHelpQuery(a.id);
  const needed = (a.needs ?? []).map((n) => NEED_TO_CATEGORY[n]).filter(Boolean);
  const [category, setCategory] = useState<HelpCategory | ''>(needed.find((c) => c !== 'THERAPY') ?? '');
  const offers = useAvailableOffersQuery(category, { skip: !isOfficer });
  const [offerId, setOfferId] = useState('');
  const [sessions, setSessions] = useState(a.needs?.includes('THERAPY') ? 4 : 0);
  const [groupAccess, setGroupAccess] = useState(false);
  const [grant, grantState] = useGrantTherapyMutation();
  const [issue, issueState] = useIssueVoucherMutation();
  const [vAct] = useVoucherActionMutation();
  if (a.status === 'REJECTED' || (!isOfficer && !data?.therapyGrants.length && !data?.vouchers.length)) return null;
  const error = grantState.error ?? issueState.error;
  return (
    <div className="mt-4 rounded-xl bg-lavender-50/70 p-4">
      <p className="mb-2 text-sm font-semibold text-lavender-700">Help given</p>
      {!data?.therapyGrants.length && !data?.vouchers.length && <p className="mb-2 text-sm text-brand-700">Nothing yet.</p>}
      <ul className="mb-3 space-y-1.5 text-sm">
        {data?.therapyGrants.map((g) => (
          <li key={g.id} className="flex flex-wrap items-center gap-2">
            <Stethoscope className="h-4 w-4 text-brand-500" aria-hidden />
            {g.sessionsGranted > 0 && <span>{g.sessionsGranted} free therapy sessions ({g.sessionsUsed} used)</span>}
            {g.groupAccess && <Badge tone="brand">Free group therapy</Badge>}
            <span className="text-brand-500">{formatDate(g.createdAt)}</span>
          </li>
        ))}
        {data?.vouchers.map((v) => (
          <li key={v.id} className="flex flex-wrap items-center gap-2">
            <Ticket className="h-4 w-4 text-lavender-600" aria-hidden />
            <span>{v.offer.title} — {v.offer.orgName}{v.offer.city ? `, ${v.offer.city}` : ''}</span>
            <Badge tone={v.status === 'USED' ? 'green' : v.status === 'CANCELLED' ? 'gray' : 'accent'}>{v.status === 'USED' ? `Used ${formatDate(v.usedAt)}` : v.status}</Badge>
            {isOfficer && v.status === 'ISSUED' && (
              <>
                <button className="text-xs font-semibold text-brand-700 underline" onClick={() => confirm('Mark as used (the provider could not confirm it)?') && void vAct({ id: v.id, action: 'redeem' })}>Mark used</button>
                <button className="text-xs font-semibold text-sos-600 underline" onClick={() => confirm('Cancel this voucher?') && void vAct({ id: v.id, action: 'cancel' })}>Cancel</button>
              </>
            )}
          </li>
        ))}
      </ul>
      {isOfficer && (
        <div className="grid gap-4 border-t border-lavender-200 pt-3 lg:grid-cols-2">
          <div>
            <p className="mb-2 text-sm font-semibold text-brand-950">Free therapy</p>
            <div className="flex flex-wrap items-end gap-2">
              <TextInput label="1-to-1 sessions" type="number" min={0} max={52} value={sessions} onChange={(e) => setSessions(Number(e.target.value))} />
              <Checkbox checked={groupAccess} onChange={setGroupAccess} label="Free group therapy" />
            </div>
            <Button size="sm" loading={grantState.isLoading} disabled={!sessions && !groupAccess} onClick={() => void grant({ id: a.id, sessions, groupAccess })}>Give free therapy</Button>
            <p className="mt-1 text-xs text-brand-600">Paid by therapists' donated time first, then the Therapy fund.</p>
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold text-brand-950">Donated service (voucher)</p>
            <div className="mb-2 flex flex-wrap gap-2">
              <select className="input max-w-[10rem]" value={category} onChange={(e) => { setCategory(e.target.value as HelpCategory | ''); setOfferId(''); }} aria-label="Kind of help">
                <option value="">All kinds</option>
                {(['THERAPY', 'MEDICAL', 'SHELTER', 'LEGAL', 'OTHER'] as HelpCategory[]).map((c) => <option key={c} value={c}>{t(`offer.categories.${c}`)}</option>)}
              </select>
              <select className="input flex-1" value={offerId} onChange={(e) => setOfferId(e.target.value)} aria-label="Offer">
                <option value="">{offers.data?.length ? 'Choose an offer…' : 'No offers available'}</option>
                {offers.data?.map((o) => <option key={o.id} value={o.id}>{o.title} — {o.orgName}{o.city ? `, ${o.city}` : ''} ({o.remaining} left)</option>)}
              </select>
            </div>
            {a.preferredArea && <p className="mb-2 text-xs text-brand-700">Preferred area: <strong>{a.preferredArea}</strong></p>}
            <Button size="sm" variant="secondary" loading={issueState.isLoading} disabled={!offerId} onClick={async () => { try { await issue({ id: a.id, offerId }).unwrap(); setOfferId(''); } catch { /* shown */ } }}>Give voucher</Button>
          </div>
        </div>
      )}
      {error && <Alert tone="error" className="mt-3">{errorMessage(error)}</Alert>}
    </div>
  );
}
