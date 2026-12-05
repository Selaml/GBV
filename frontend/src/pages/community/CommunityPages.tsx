import { Ban, Flag, MessageCircle, PenLine, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { errorMessage } from '../../api/baseApi';
import {
  useAddCommentMutation,
  useBlockAuthorMutation,
  useCreatePostMutation,
  useDeleteCommentMutation,
  useDeletePostMutation,
  useMyPostsQuery,
  usePostQuery,
  usePostsQuery,
  useReportContentMutation,
} from '../../api/communityApi';
import { useSession } from '../../app/hooks';
import { LANGUAGES } from '../../i18n';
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
  TextArea,
  TextInput,
  formatDate,
} from '../../components/kit';

export function CommunityPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [language, setLanguage] = useState('');
  const { data, isLoading } = usePostsQuery({ page, ...(language ? { language } : {}) });
  return (
    <div className="container-page py-12">
      <PageHeader
        title={t('community.title')}
        subtitle={t('community.subtitle')}
        actions={<ButtonLink to="/community/write" variant="accent" icon={<PenLine className="h-4 w-4" />}>{t('community.write')}</ButtonLink>}
      />
      <div className="mb-6 max-w-xs">
        <select className="input" value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Language">
          <option value="">{t('common.all')}</option>
          {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
        </select>
      </div>
      {isLoading ? <Spinner /> : !data?.items.length ? <EmptyState title={t('common.empty')} /> : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {data.items.map((p) => (
              <Link key={p.id} to={`/community/${p.id}`} className="card flex flex-col transition hover:-translate-y-0.5 hover:shadow-md">
                <h2 className="text-xl">{p.title}</h2>
                <p className="mt-2 line-clamp-4 text-brand-700">{p.excerpt}</p>
                <div className="mt-auto flex items-center gap-3 pt-4 text-sm text-brand-500">
                  <span>{p.author ?? t('community.anonymousAuthor')}</span>
                  <span>·</span>
                  <span>{formatDate(p.publishedAt)}</span>
                  <span className="ml-auto inline-flex items-center gap-1"><MessageCircle className="h-4 w-4" />{p.comments}</span>
                </div>
              </Link>
            ))}
          </div>
          {data.total > data.limit && (
            <div className="mt-8 flex justify-center gap-2">
              <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>{t('common.back')}</Button>
              <Button variant="secondary" disabled={page * data.limit >= data.total} onClick={() => setPage((p) => p + 1)}>{t('common.next')}</Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ReportBlockButtons({ targetType, targetId }: { targetType: 'POST' | 'COMMENT'; targetId: string }) {
  const { t } = useTranslation();
  const { token } = useSession();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [report, reportState] = useReportContentMutation();
  const [block] = useBlockAuthorMutation();
  const [done, setDone] = useState<string | null>(null);
  if (!token) return null;
  return (
    <span className="inline-flex gap-1">
      <button className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-brand-500 hover:bg-brand-50" onClick={() => setOpen(true)}>
        <Flag className="h-3.5 w-3.5" /> {t('community.report')}
      </button>
      <button
        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-brand-500 hover:bg-brand-50"
        onClick={async () => {
          if (!confirm(t('community.block') + '?')) return;
          await block({ targetType, targetId });
          setDone(t('community.block'));
        }}
      >
        <Ban className="h-3.5 w-3.5" /> {t('community.block')}
      </button>
      {done && <span className="text-xs text-emerald-700">✓</span>}
      <Modal open={open} onClose={() => setOpen(false)} title={t('community.report')}>
        <TextArea label={t('community.reportReason')} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
        {reportState.isSuccess && <Alert tone="success" className="mb-3">✓</Alert>}
        <Button
          disabled={reason.trim().length < 3}
          loading={reportState.isLoading}
          onClick={async () => {
            await report({ targetType, targetId, reason: reason.trim() });
            setOpen(false);
            setReason('');
          }}
        >
          {t('common.submit')}
        </Button>
      </Modal>
    </span>
  );
}

export function StoryPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const { token } = useSession();
  const { data: p, isLoading } = usePostQuery(id);
  const [comment, setComment] = useState('');
  const [anon, setAnon] = useState(false);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [add, addState] = useAddCommentMutation();
  const [del] = useDeleteCommentMutation();
  const [held, setHeld] = useState(false);
  if (isLoading) return <Spinner />;
  if (!p) return <div className="container-page py-12"><EmptyState title={t('common.empty')} /></div>;

  const top = p.comments.filter((c) => !c.parentId);
  const replies = (id: string) => p.comments.filter((c) => c.parentId === id);

  return (
    <div className="container-page max-w-3xl py-10">
      <Link to="/community" className="text-sm font-semibold text-brand-700 hover:underline">← {t('community.title')}</Link>
      <article className="mt-4">
        <h1 className="text-3xl">{p.title}</h1>
        <div className="mt-3 flex items-center gap-3 text-sm text-brand-500">
          <span>{p.author ?? t('community.anonymousAuthor')}</span>·<span>{formatDate(p.publishedAt)}</span>
          {p.status !== 'PUBLISHED' && <Badge tone="accent">{t(`community.statuses.${p.status}`)}</Badge>}
          <span className="ml-auto"><ReportBlockButtons targetType="POST" targetId={p.id} /></span>
        </div>
        <div className="mt-6 text-lg leading-relaxed whitespace-pre-wrap text-brand-900">{p.body}</div>
      </article>

      <section className="mt-12">
        <h2 className="mb-4 text-2xl">{t('community.comments')} ({p.comments.length})</h2>
        <ul className="space-y-4">
          {top.map((c) => (
            <li key={c.id} className="card !p-4">
              <Comment c={c} onReply={() => setReplyTo(c.id)} onDelete={() => void del(c.id)} />
              {replies(c.id).map((r) => (
                <div key={r.id} className="mt-3 ml-6 border-l-2 border-brand-100 pl-4">
                  <Comment c={r} onDelete={() => void del(r.id)} />
                </div>
              ))}
            </li>
          ))}
        </ul>
        {token ? (
          <form
            className="card mt-6"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const res = await add({ postId: p.id, body: comment.trim(), anonymous: anon, parentId: replyTo ?? undefined }).unwrap();
                setHeld(res.held);
                setComment('');
                setReplyTo(null);
              } catch {
                /* shown */
              }
            }}
          >
            {replyTo && <p className="mb-2 text-sm text-brand-600">↳ Replying · <button type="button" className="underline" onClick={() => setReplyTo(null)}>{t('common.cancel')}</button></p>}
            <TextArea label={t('community.addComment')} rows={3} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={3000} />
            <Checkbox checked={anon} onChange={setAnon} label={t('community.anonymous')} />
            {held && <Alert tone="info" className="my-2">{t('community.commentHeld')}</Alert>}
            {addState.error && <Alert tone="error" className="my-2">{errorMessage(addState.error)}</Alert>}
            <Button type="submit" className="mt-2" disabled={!comment.trim()} loading={addState.isLoading}>{t('common.submit')}</Button>
          </form>
        ) : (
          <p className="mt-6 text-sm text-brand-600"><Link to="/login" className="underline">{t('common.signInToContinue')}</Link></p>
        )}
      </section>
    </div>
  );
}

function Comment({ c, onReply, onDelete }: { c: { id: string; body: string; author: string | null; isMine: boolean; createdAt: string }; onReply?: () => void; onDelete: () => void }) {
  const { t } = useTranslation();
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold text-brand-900">{c.author ?? t('community.anonymousAuthor')}</span>
        <span className="text-brand-400">{formatDate(c.createdAt, true)}</span>
        <span className="ml-auto flex items-center gap-1">
          {onReply && <button onClick={onReply} className="rounded-lg px-2 py-1 text-xs text-brand-600 hover:bg-brand-50">Reply</button>}
          {c.isMine ? (
            <button onClick={onDelete} className="rounded-lg p-1 text-sos-600 hover:bg-sos-50" aria-label={t('common.delete')}><Trash2 className="h-3.5 w-3.5" /></button>
          ) : (
            <ReportBlockButtons targetType="COMMENT" targetId={c.id} />
          )}
        </span>
      </div>
      <p className="mt-1 whitespace-pre-wrap text-brand-800">{c.body}</p>
    </div>
  );
}

export function WriteStoryPage() {
  const { t } = useTranslation();
  const { language } = useSession();
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [anonymous, setAnonymous] = useState(true);
  const [lang, setLang] = useState<string>(language);
  const [create, { isLoading, error, isSuccess }] = useCreatePostMutation();
  if (isSuccess)
    return (
      <div className="container-page max-w-xl py-16">
        <Alert tone="success" title={t('community.sentForReview')} />
        <Button className="mt-4" onClick={() => navigate('/my/stories')}>{t('nav.myStories')}</Button>
      </div>
    );
  return (
    <div className="container-page max-w-3xl py-12">
      <PageHeader title={t('community.write')} />
      <form className="card" onSubmit={(e) => { e.preventDefault(); void create({ title, body, anonymous, language: lang }); }}>
        <Alert tone="warning" className="mb-4">{t('community.bodyHint')}</Alert>
        <TextInput label={t('community.titleLabel')} value={title} onChange={(e) => setTitle(e.target.value)} required minLength={3} maxLength={160} />
        <TextArea label={t('community.bodyLabel')} rows={12} value={body} onChange={(e) => setBody(e.target.value)} required minLength={30} maxLength={20000} />
        <SelectInput label="Language" value={lang} onChange={(e) => setLang(e.target.value)} options={LANGUAGES.map((l) => ({ value: l.code, label: l.label }))} />
        <Checkbox checked={anonymous} onChange={setAnonymous} label={t('community.anonymous')} />
        {error && <Alert tone="error" className="my-3">{errorMessage(error)}</Alert>}
        <Button type="submit" className="mt-3" loading={isLoading}>{t('common.submit')}</Button>
      </form>
    </div>
  );
}

export function MyStoriesPage() {
  const { t } = useTranslation();
  const { data, isLoading } = useMyPostsQuery();
  const [del] = useDeletePostMutation();
  return (
    <div>
      <div className="mb-5 flex justify-end">
        <ButtonLink to="/community/write" variant="accent" size="sm">{t('community.write')}</ButtonLink>
      </div>
      {isLoading ? <Spinner /> : !data?.length ? <EmptyState title={t('common.empty')} /> : (
        <ul className="space-y-3">
          {data.map((p) => (
            <li key={p.id} className="card flex flex-wrap items-center gap-3">
              <div className="flex-1">
                <Link to={`/community/${p.id}`} className="font-semibold text-brand-900 hover:underline">{p.title}</Link>
                <p className="text-sm text-brand-600">{formatDate(p.createdAt)}</p>
                {p.moderationNote && <p className="mt-1 text-sm text-accent-700">{p.moderationNote}</p>}
              </div>
              <Badge tone={p.status === 'PUBLISHED' ? 'green' : p.status === 'PENDING' ? 'accent' : 'red'}>{t(`community.statuses.${p.status}`)}</Badge>
              <Button variant="ghost" size="sm" className="!text-sos-600" onClick={() => confirm(t('common.delete') + '?') && void del(p.id)}>{t('common.delete')}</Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
