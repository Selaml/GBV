import { ArrowLeft, Building2, MessagesSquare } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { errorMessage } from '../../api/baseApi';
import {
  useChatMessagesQuery,
  useConversationsQuery,
  useSendChatFileMutation,
  useSendSurvivorMessageMutation,
} from '../../api/reportsApi';
import type { Conversation } from '../../api/types';
import { ChatBox } from '../../components/ChatBox';
import { StatusBadge } from '../../components/StatusTimeline';
import { EmptyState, Spinner, cx, formatDate } from '../../components/kit';

/** Live chat with one institution about one report. Checks for new messages every few seconds. */
export function SurvivorChat({ reportId, recipientId, otherName, className }: { reportId: string; recipientId: string; otherName: string; className?: string }) {
  const { data = [] } = useChatMessagesQuery({ id: reportId, recipientId }, { pollingInterval: 5000, skipPollingIfUnfocused: true });
  const [send, sendState] = useSendSurvivorMessageMutation();
  const [sendFile, fileState] = useSendChatFileMutation();
  const err = sendState.error ?? fileState.error;
  return (
    <ChatBox
      className={className}
      messages={data}
      mine="SURVIVOR"
      otherName={otherName}
      sending={sendState.isLoading || fileState.isLoading}
      error={err ? errorMessage(err) : null}
      fileUrl={(m) => `/reports/${reportId}/recipients/${recipientId}/messages/${m.id}/file`}
      onSend={async (body) => {
        try {
          await send({ id: reportId, recipientId, body }).unwrap();
          return true;
        } catch {
          return false;
        }
      }}
      onFile={async (file, caption) => {
        try {
          await sendFile({ id: reportId, recipientId, file, caption }).unwrap();
          return true;
        } catch {
          return false;
        }
      }}
    />
  );
}

function ConversationRow({ c, active }: { c: Conversation; active: boolean }) {
  const { t } = useTranslation();
  const last = c.lastMessage;
  return (
    <Link
      to={`/my/messages/${c.reportId}/${c.recipientId}`}
      className={cx('flex items-start gap-3 rounded-xl p-3 transition', active ? 'bg-brand-50' : 'hover:bg-sand')}
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-foreground">
        <Building2 className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className={cx('truncate text-brand-950', c.unread ? 'font-semibold' : 'font-semibold')}>{c.institution.name}</span>
          <span className="shrink-0 text-xs text-brand-500">{formatDate(c.lastActivityAt)}</span>
        </span>
        <span className="flex items-center justify-between gap-2">
          <span className={cx('truncate text-sm', c.unread ? 'font-semibold text-brand-900' : 'text-brand-600')}>
            {last ? `${last.sender === 'SURVIVOR' ? `${t('track.you')}: ` : ''}${last.body || last.attachment?.name || ''}` : t('chat.noMessagesYet')}
          </span>
          {!!c.unread && (
            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-accent-300 px-1.5 text-xs font-semibold text-ink">{c.unread}</span>
          )}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-brand-600">
          {c.violenceType ? t(`violence.${c.violenceType}`) : ''} <StatusBadge status={c.status} />
        </span>
      </span>
    </Link>
  );
}

/** My space → Messages: every conversation with an institution, like a messaging app. */
export function MessagesPage() {
  const { t } = useTranslation();
  const { reportId, recipientId } = useParams();
  const { data, isLoading } = useConversationsQuery(undefined, { pollingInterval: 10000, skipPollingIfUnfocused: true });
  if (isLoading) return <Spinner />;
  if (!data?.length) {
    return (
      <EmptyState icon={<MessagesSquare />} title={t('chat.noConversations')}>
        {t('chat.noConversationsText')}
      </EmptyState>
    );
  }
  const current = data.find((c) => c.recipientId === recipientId);
  return (
    <div className="grid h-[70vh] min-h-[480px] overflow-hidden rounded-xl border border-brand-100 bg-card shadow-soft md:grid-cols-[320px_1fr]">
      <aside className={cx('overflow-y-auto border-r border-brand-100 p-2', current && 'hidden md:block')}>
        {data.map((c) => (
          <ConversationRow key={c.recipientId} c={c} active={c.recipientId === recipientId} />
        ))}
      </aside>
      {current && reportId ? (
        <section className="flex min-h-0 flex-col">
          <header className="flex items-center gap-3 border-b border-brand-100 px-4 py-3">
            <Link to="/my/messages" className="rounded-full p-1.5 hover:bg-sand md:hidden" aria-label={t('common.back')}>
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-brand-950">{current.institution.name}</p>
              <Link to={`/my/reports/${reportId}`} className="text-xs font-semibold text-brand-600 underline">{t('chat.openReport')}</Link>
            </div>
            <StatusBadge status={current.status} />
          </header>
          <SurvivorChat key={recipientId} reportId={reportId} recipientId={current.recipientId} otherName={current.institution.name} className="min-h-0 flex-1" />
        </section>
      ) : (
        <div className="hidden items-center justify-center p-8 text-center text-brand-600 md:flex">
          <div>
            <MessagesSquare className="mx-auto mb-3 h-10 w-10 text-lavender-400" aria-hidden />
            {t('chat.pickConversation')}
          </div>
        </div>
      )}
    </div>
  );
}
