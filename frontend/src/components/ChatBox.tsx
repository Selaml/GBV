import { Check, CheckCheck, FileText, Loader2, Paperclip, Send, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { downloadFile } from '../api/baseApi';
import type { ReportMessage } from '../api/types';
import { useSession } from '../app/hooks';
import { Alert, cx, formatBytes, formatDate } from './kit';

function dayLabel(d: Date, t: (k: string) => string) {
  const today = new Date();
  const y = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return t('chat.today');
  if (d.toDateString() === y.toDateString()) return t('chat.yesterday');
  return formatDate(d);
}

/**
 * A secure chat between a survivor and one institution, used on both sides.
 * Text and files are stored encrypted; "seen" ticks show when the other side opened them.
 */
export function ChatBox({
  messages,
  mine,
  otherName,
  onSend,
  onFile,
  fileUrl,
  sending,
  error,
  className,
}: {
  messages: ReportMessage[];
  mine: 'SURVIVOR' | 'INSTITUTION';
  otherName: string;
  onSend: (text: string) => Promise<boolean>;
  onFile: (file: File, caption: string) => Promise<boolean>;
  /** API path to download a message's file. */
  fileUrl: (m: ReportMessage) => string;
  sending?: boolean;
  error?: string | null;
  className?: string;
}) {
  const { t } = useTranslation();
  const { token } = useSession();
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  async function submit() {
    if (sending) return;
    const ok = file ? await onFile(file, text) : text.trim() ? await onSend(text.trim()) : false;
    if (ok) {
      setText('');
      setFile(null);
    }
  }

  let lastDay = '';
  return (
    <div className={cx('flex min-h-0 flex-col', className)}>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-sand/60 p-4" aria-live="polite">
        {!messages.length && <p className="py-10 text-center text-sm text-brand-600">{t('chat.empty', { name: otherName })}</p>}
        {messages.map((m) => {
          const own = m.sender === mine;
          const d = new Date(m.createdAt);
          const day = d.toDateString();
          const showDay = day !== lastDay;
          lastDay = day;
          return (
            <div key={m.id}>
              {showDay && (
                <p className="my-3 text-center">
                  <span className="rounded-full bg-card px-3 py-1 text-xs font-semibold text-brand-600 shadow-sm">{dayLabel(d, t)}</span>
                </p>
              )}
              <div className={cx('flex', own ? 'justify-end' : 'justify-start')}>
                <div
                  className={cx(
                    'max-w-[80%] rounded-xl px-4 py-2.5 text-[15px] shadow-sm',
                    own ? 'rounded-br-lg bg-primary text-primary-foreground' : 'rounded-bl-lg bg-card text-brand-950',
                  )}
                >
                  {m.attachment && (
                    <button
                      type="button"
                      onClick={() => void downloadFile(fileUrl(m), token ? { Authorization: `Bearer ${token}` } : {}, m.attachment!.name)}
                      className={cx(
                        'mb-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm',
                        own ? 'bg-card/15 hover:bg-card/25' : 'bg-sand hover:bg-brand-100',
                      )}
                    >
                      <FileText className="h-5 w-5 shrink-0" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{m.attachment.name}</span>
                        <span className="block text-xs opacity-80">{formatBytes(m.attachment.size)}</span>
                      </span>
                    </button>
                  )}
                  {m.body && <p className="whitespace-pre-wrap">{m.body}</p>}
                  <p className={cx('mt-1 flex items-center justify-end gap-1 text-[11px]', own ? 'text-white/80' : 'text-brand-500')}>
                    {d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                    {own &&
                      (m.readAt ? (
                        <CheckCheck className="h-3.5 w-3.5" aria-label={t('chat.seen')} />
                      ) : (
                        <Check className="h-3.5 w-3.5" aria-label={t('chat.sent')} />
                      ))}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {error && <Alert tone="error" className="m-3 !mb-0">{error}</Alert>}
      {file && (
        <div className="mx-3 mt-3 flex items-center gap-2 rounded-xl bg-sand px-3 py-2 text-sm">
          <Paperclip className="h-4 w-4 text-brand-500" aria-hidden />
          <span className="min-w-0 flex-1 truncate">{file.name}</span>
          <span className="text-brand-600">{formatBytes(file.size)}</span>
          <button onClick={() => setFile(null)} className="rounded-full p-1 hover:bg-card" aria-label={t('common.delete')}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      <form
        className="flex items-end gap-2 border-t border-brand-100 bg-card p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-brand-600 hover:bg-sand"
          aria-label={t('chat.attach')}
          title={t('chat.attach')}
        >
          <Paperclip className="h-5 w-5" />
        </button>
        <input
          ref={fileInput}
          type="file"
          className="sr-only"
          accept="image/*,application/pdf,audio/*,video/*,text/plain"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) setFile(f);
          }}
        />
        <textarea
          className="input max-h-32 min-h-11 flex-1 resize-none !rounded-xl !py-2.5"
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void submit();
            }
          }}
          placeholder={file ? t('chat.caption') : t('chat.placeholder')}
          maxLength={4000}
          aria-label={t('chat.placeholder')}
        />
        <button
          type="submit"
          disabled={sending || (!text.trim() && !file)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
          aria-label={t('track.send')}
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>
      <p className="bg-card px-4 pb-2 text-center text-[11px] text-brand-600">{t('chat.secureNote')}</p>
    </div>
  );
}
