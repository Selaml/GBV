import { Check, FileText, Plus, Send, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useAdminGuidanceQuery,
  useCreateGuidanceMutation,
  useGuidanceActionMutation,
  useReviewTherapistMutation,
  useTherapistApplicationsQuery,
  useUpdateGuidanceMutation,
} from '../../api/adminApi';
import { downloadFile, errorMessage } from '../../api/baseApi';
import { VIOLENCE_TYPES, type GuidanceArticle, type GuidanceContent, type ViolenceType } from '../../api/types';
import { useHasRole, useSession } from '../../app/hooks';
import { LANGUAGES } from '../../i18n';
import { Alert, Badge, Button, EmptyState, Modal, PageHeader, SelectInput, Spinner, Tabs, TextArea, TextInput, formatDate } from '../../components/kit';

const EMPTY: GuidanceContent = { title: '', summary: '', urgentSteps: [], whatToDo: [], whatNotToDo: [], evidenceTips: [], rights: [], whoToContact: '' };
const LIST_FIELDS: { key: keyof GuidanceContent; label: string }[] = [
  { key: 'urgentSteps', label: 'Urgent, time-sensitive steps' },
  { key: 'whatToDo', label: 'What to do' },
  { key: 'whatNotToDo', label: 'What not to do' },
  { key: 'evidenceTips', label: 'Keeping evidence' },
  { key: 'rights', label: 'Rights' },
];

function GuidanceEditor({ article, onDone }: { article: GuidanceArticle | null; onDone: () => void }) {
  const { t } = useTranslation();
  const [category, setCategory] = useState<ViolenceType>(article?.category ?? 'SEXUAL');
  const [language, setLanguage] = useState(article?.language ?? 'am');
  const [d, setD] = useState<GuidanceContent>(article?.draft ?? EMPTY);
  const [create, cState] = useCreateGuidanceMutation();
  const [update, uState] = useUpdateGuidanceMutation();
  const toText = (a: string[]) => a.join('\n');
  const toList = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
  const error = cState.error ?? uState.error;
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          if (article) await update({ id: article.id, draft: d }).unwrap();
          else await create({ category, language, draft: d }).unwrap();
          onDone();
        } catch {
          /* shown */
        }
      }}
    >
      {!article && (
        <div className="grid gap-x-4 sm:grid-cols-2">
          <SelectInput label="Topic" value={category} onChange={(e) => setCategory(e.target.value as ViolenceType)} options={VIOLENCE_TYPES.map((v) => ({ value: v, label: t(`violence.${v}`) }))} />
          <SelectInput label="Language" value={language} onChange={(e) => setLanguage(e.target.value)} options={LANGUAGES.map((l) => ({ value: l.code, label: l.label }))} />
        </div>
      )}
      <TextInput label="Title" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} required />
      <TextArea label="Summary" rows={3} value={d.summary} onChange={(e) => setD({ ...d, summary: e.target.value })} required />
      {LIST_FIELDS.map((f) => (
        <TextArea key={f.key} label={f.label} hint="One item per line. Simple language." rows={4} value={toText(d[f.key] as string[])} onChange={(e) => setD({ ...d, [f.key]: toList(e.target.value) })} />
      ))}
      <TextArea label="Who to contact" rows={2} value={d.whoToContact} onChange={(e) => setD({ ...d, whoToContact: e.target.value })} required />
      <Alert className="mb-3">Saving puts the article back into draft. The public keeps seeing the last approved version until a reviewer approves the new one.</Alert>
      {error && <Alert tone="error" className="mb-3">{errorMessage(error)}</Alert>}
      <Button type="submit" loading={cState.isLoading || uState.isLoading}>Save draft</Button>
    </form>
  );
}

const STATUS_TONE = { DRAFT: 'gray', IN_REVIEW: 'accent', PUBLISHED: 'green', REJECTED: 'red' } as const;

export function GuidanceAdminPage() {
  const { t } = useTranslation();
  const isEditor = useHasRole('CONTENT_EDITOR');
  const isReviewer = useHasRole('CONTENT_REVIEWER');
  const { data, isLoading } = useAdminGuidanceQuery();
  const [act, actState] = useGuidanceActionMutation();
  const [editing, setEditing] = useState<GuidanceArticle | 'new' | null>(null);
  const [reviewing, setReviewing] = useState<GuidanceArticle | null>(null);
  const [note, setNote] = useState('');
  const [filter, setFilter] = useState<'all' | 'review'>(isReviewer && !isEditor ? 'review' : 'all');
  const items = (data ?? []).filter((a) => filter === 'all' || a.status === 'IN_REVIEW');
  return (
    <>
      <PageHeader
        title={t('staff.guidance')}
        subtitle="Editors write; a doctor or lawyer reviews and approves before anything is published. A reviewer cannot approve their own edits."
        actions={isEditor && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>New article</Button>}
      />
      <Tabs value={filter} onChange={setFilter} tabs={[{ value: 'all', label: t('common.all') }, { value: 'review', label: 'Waiting for review', count: data?.filter((a) => a.status === 'IN_REVIEW').length }]} />
      {actState.error && <Alert tone="error" className="mb-4">{errorMessage(actState.error)}</Alert>}
      {isLoading ? <Spinner /> : !items.length ? <EmptyState title="Nothing here." /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {items.map((a) => (
            <div key={a.id} className="card">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <Badge tone={STATUS_TONE[a.status]}>{a.status.replace('_', ' ')}</Badge>
                <Badge tone="gray">{a.language.toUpperCase()}</Badge>
                <span className="text-xs text-brand-500">{t(`violence.${a.category}`)}</span>
              </div>
              <p className="font-semibold">{a.draft.title}</p>
              <p className="text-xs text-brand-500">Updated {formatDate(a.updatedAt, true)}{a.lastReviewedAt ? ` · reviewed ${formatDate(a.lastReviewedAt)}` : ' · never reviewed'}</p>
              {a.reviewNote && <p className="mt-2 rounded-lg bg-brand-50 p-2 text-sm">{a.reviewNote}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                {isEditor && <Button size="sm" variant="secondary" icon={<FileText className="h-4 w-4" />} onClick={() => setEditing(a)}>{t('common.edit')}</Button>}
                {isEditor && (a.status === 'DRAFT' || a.status === 'REJECTED') && <Button size="sm" icon={<Send className="h-4 w-4" />} onClick={() => void act({ id: a.id, action: 'submit' })}>Send for review</Button>}
                {isReviewer && a.status === 'IN_REVIEW' && <Button size="sm" variant="accent" onClick={() => { setReviewing(a); setNote(''); }}>Review</Button>}
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'New article' : 'Edit draft'} wide>
        {editing && <GuidanceEditor article={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Modal>
      <Modal open={!!reviewing} onClose={() => setReviewing(null)} title="Review article" wide>
        {reviewing && (
          <div>
            <h3 className="text-xl">{reviewing.draft.title}</h3>
            <p className="mt-2 text-brand-800">{reviewing.draft.summary}</p>
            {LIST_FIELDS.map((f) => (reviewing.draft[f.key] as string[]).length ? (
              <div key={f.key} className="mt-4">
                <p className="font-semibold">{f.label}</p>
                <ul className="mt-1 list-disc pl-5 text-sm">{(reviewing.draft[f.key] as string[]).map((x, i) => <li key={i}>{x}</li>)}</ul>
              </div>
            ) : null)}
            <p className="mt-4 text-sm"><strong>Who to contact:</strong> {reviewing.draft.whoToContact}</p>
            <div className="mt-6 border-t border-brand-100 pt-4">
              <TextArea label="Review note" hint="Required when sending back for changes." rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
              <div className="flex gap-2">
                <Button variant="accent" icon={<Check className="h-4 w-4" />} loading={actState.isLoading} onClick={async () => { try { await act({ id: reviewing.id, action: 'approve', note: note || undefined }).unwrap(); setReviewing(null); } catch { /* shown */ } }}>Approve & publish</Button>
                <Button variant="secondary" icon={<X className="h-4 w-4" />} disabled={!note.trim()} onClick={async () => { try { await act({ id: reviewing.id, action: 'reject', note }).unwrap(); setReviewing(null); } catch { /* shown */ } }}>Send back</Button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

export function TherapistsAdminPage() {
  const { token } = useSession();
  const [status, setStatus] = useState<'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING');
  const { data, isLoading } = useTherapistApplicationsQuery(status);
  const [review, state] = useReviewTherapistMutation();
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const doc = (id: string, kind: 'license' | 'id') => downloadFile(`/admin/therapists/${id}/documents/${kind}`, { Authorization: `Bearer ${token}` }, `${kind}-${id.slice(0, 8)}`);
  return (
    <>
      <PageHeader title="Therapist applications" subtitle="Check the license and identity document before approving. Every document view is recorded." />
      <Tabs value={status} onChange={setStatus} tabs={[{ value: 'PENDING', label: 'Waiting' }, { value: 'APPROVED', label: 'Approved' }, { value: 'REJECTED', label: 'Rejected' }]} />
      {state.error && <Alert tone="error" className="mb-4">{errorMessage(state.error)}</Alert>}
      {isLoading ? <Spinner /> : !data?.length ? <EmptyState title="No applications." /> : (
        <div className="space-y-4">
          {data.map((p) => (
            <div key={p.id} className="card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-semibold">{p.displayName}</p>
                  <p className="text-sm text-brand-600">License {p.licenseNumber} · {p.languages.join(', ')} · {p.gender} · applied {formatDate(p.createdAt)}</p>
                  <p className="mt-1 text-sm">{p.specialties.join(', ')}</p>
                </div>
                <Badge tone={p.status === 'APPROVED' ? 'green' : p.status === 'REJECTED' ? 'red' : 'accent'}>{p.status}</Badge>
              </div>
              <p className="mt-3 text-sm whitespace-pre-wrap text-brand-800">{p.bio}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" disabled={!p.licenseDocKey} onClick={() => void doc(p.id, 'license')}>{p.licenseDocKey ? 'View license' : 'No license uploaded'}</Button>
                <Button size="sm" variant="secondary" disabled={!p.idDocKey} onClick={() => void doc(p.id, 'id')}>{p.idDocKey ? 'View ID' : 'No ID uploaded'}</Button>
                {p.status === 'PENDING' && (
                  <>
                    <Button size="sm" variant="accent" loading={state.isLoading} onClick={() => void review({ id: p.id, approve: true })}>Approve</Button>
                    <Button size="sm" variant="ghost" className="!text-sos-600" onClick={() => { setRejecting(p.id); setNote(''); }}>Reject</Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!rejecting} onClose={() => setRejecting(null)} title="Reject application">
        <TextArea label="Reason (shown to the applicant)" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        <Button variant="danger" disabled={!note.trim()} onClick={async () => { if (rejecting) { await review({ id: rejecting, approve: false, note }); setRejecting(null); } }}>Reject</Button>
      </Modal>
    </>
  );
}
