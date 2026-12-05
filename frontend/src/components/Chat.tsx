import { Bot, Maximize2, MessageCircleHeart, Phone, RotateCcw, Send, ShieldAlert, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { errorMessage } from '../api/baseApi';
import { useChatMutation } from '../api/publicApi';
import type { ChatResponse, ChatTurn } from '../api/types';
import { useSession } from '../app/hooks';
import { Alert, cx } from './kit';

/** Renders **bold** and line breaks from the assistant without using innerHTML. */
export function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split('\n').map((line, i) => (
        <p key={i} className={line.trim() ? 'mb-1.5 last:mb-0' : 'mb-2'}>
          {line.split(/(\*\*[^*]+\*\*)/g).map((part, j) =>
            part.startsWith('**') && part.endsWith('**') ? <strong key={j}>{part.slice(2, -2)}</strong> : <span key={j}>{part}</span>,
          )}
        </p>
      ))}
    </>
  );
}

/** One conversation. It lives in memory only: closing the tab forgets it. */
export function useAssistantChat() {
  const { language } = useSession();
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [last, setLast] = useState<ChatResponse | null>(null);
  const [chat, { isLoading, error, reset: resetError }] = useChatMutation();

  async function send(text: string) {
    const content = text.trim();
    if (!content || isLoading) return;
    const next = [...messages, { role: 'user' as const, content }];
    setMessages(next);
    try {
      const res = await chat({ messages: next, language }).unwrap();
      setLast(res);
      setMessages([...next, { role: 'assistant', content: res.reply }]);
    } catch {
      setMessages(next);
    }
  }

  function reset() {
    setMessages([]);
    setLast(null);
    resetError();
  }

  return { messages, last, send, reset, isLoading, error };
}

export type AssistantChat = ReturnType<typeof useAssistantChat>;

/** The conversation itself: crisis banner, messages, starters, suggestions and the input. */
export function ChatConversation({ chat, compact }: { chat: AssistantChat; compact?: boolean }) {
  const { t } = useTranslation();
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const { messages, last, isLoading, error } = chat;
  const starters = t('assistant.starters', { returnObjects: true }) as string[];

  useEffect(() => {
    // Braces matter: newer browsers return a Promise from scrollIntoView.
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isLoading]);

  const s = last?.suggestions;
  const hasSuggestions = !!s && (s.guidance.length + s.hospitals.length + s.institutions.length + s.therapists.length > 0);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {last?.crisis && (
        <div className="border-b border-sos-100 bg-sos-50 p-3">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-sos-700">
            <ShieldAlert className="h-4 w-4" /> {t('safety.emergency')}
          </p>
          <div className="flex flex-wrap gap-2">
            {last.emergencyContacts.map((c) => (
              <a key={c.number} href={`tel:${c.number}`} className="inline-flex items-center gap-1.5 rounded-full bg-sos-600 px-4 py-2 text-sm font-semibold text-white">
                <Phone className="h-4 w-4" /> {c.label} {c.number}
              </a>
            ))}
          </div>
        </div>
      )}

      <div className={cx('min-h-0 flex-1 space-y-3 overflow-y-auto', compact ? 'p-4' : 'p-5 sm:p-6')} aria-live="polite">
        {!messages.length && (
          <div className={cx('text-center', compact ? 'py-2' : 'py-8')}>
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-border bg-muted text-foreground">
              <Bot className="h-6 w-6" />
            </div>
            <p className="mx-auto mb-4 max-w-xs text-sm text-brand-700">{t('assistant.welcome')}</p>
            <div className="mx-auto flex max-w-md flex-col gap-2">
              {starters.map((st) => (
                <button
                  key={st}
                  onClick={() => void chat.send(st)}
                  className="rounded-xl border border-brand-100 bg-card px-4 py-2.5 text-left text-sm text-brand-900 transition hover:border-brand-300 hover:bg-brand-50"
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={cx('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
            <div
              className={cx(
                'max-w-[85%] rounded-xl px-4 py-2.5 text-[15px] leading-relaxed',
                m.role === 'user' ? 'rounded-br-lg bg-primary text-primary-foreground' : 'rounded-bl-lg bg-sand text-brand-950',
              )}
            >
              {m.role === 'assistant' ? <RichText text={m.content} /> : m.content}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex">
            <div className="rounded-xl rounded-bl-lg bg-sand px-4 py-3">
              <span className="inline-flex gap-1" aria-label="…">
                <span className="h-2 w-2 animate-bounce rounded-full bg-brand-400" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-brand-400 [animation-delay:120ms]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-brand-400 [animation-delay:240ms]" />
              </span>
            </div>
          </div>
        )}
        {hasSuggestions && !isLoading && (
          <div className="rounded-xl border border-lavender-200 bg-lavender-50 p-3 text-sm">
            <p className="mb-1.5 font-semibold text-brand-900">{t('assistant.suggestions')}</p>
            <ul className="space-y-1">
              {s!.guidance.map((g) => (
                <li key={g.category}><Link className="font-medium text-brand-700 underline" to={`/guidance/${g.category}`}>{g.title}</Link></li>
              ))}
              {s!.therapists.map((th) => (
                <li key={th.id}><Link className="font-medium text-brand-700 underline" to={`/therapy/${th.id}`}>{th.displayName}</Link></li>
              ))}
              {s!.hospitals.map((h) => (
                <li key={h.id} className="text-brand-800">{h.name} — {h.city} {h.phone && <a className="underline" href={`tel:${h.phone}`}>{h.phone}</a>}</li>
              ))}
              {s!.institutions.map((x) => (
                <li key={x.id} className="text-brand-800">{x.name} — {x.city}</li>
              ))}
            </ul>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {error && <Alert tone="error" className="mx-3 mb-2">{errorMessage(error)}</Alert>}
      <form
        className="flex items-center gap-2 border-t border-brand-100 bg-card p-3"
        onSubmit={(e) => {
          e.preventDefault();
          const text = input;
          setInput('');
          void chat.send(text);
        }}
      >
        <input
          className="input !rounded-full"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t('assistant.placeholder')}
          maxLength={4000}
          aria-label={t('assistant.placeholder')}
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
          aria-label={t('assistant.send')}
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}

/**
 * The round chat button shown on every public page. Opens a small chat window;
 * the conversation stays while moving between pages, and is forgotten when the tab closes.
 */
export function ChatLauncher() {
  const { t } = useTranslation();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const chat = useAssistantChat();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  // The full chat page has its own conversation.
  if (location.pathname === '/ask') return null;

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-label={t('assistant.title')}
          className="fixed inset-x-2 top-16 bottom-24 z-50 flex flex-col overflow-hidden rounded-xl border border-brand-100 bg-cream shadow-2xl sm:inset-x-auto sm:top-auto sm:right-6 sm:bottom-24 sm:h-[600px] sm:max-h-[calc(100vh-8rem)] sm:w-[400px]"
        >
          <div className="flex items-center gap-3 bg-brand-600 px-4 py-3 text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-card/20">
              <Bot className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{t('assistant.title')}</p>
              <p className="truncate text-xs text-white/85">{t('assistant.privateNote')}</p>
            </div>
            {!!chat.messages.length && (
              <button onClick={chat.reset} className="rounded-full p-2 hover:bg-card/15" aria-label={t('assistant.newChat')} title={t('assistant.newChat')}>
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
            <Link to="/ask" onClick={() => setOpen(false)} className="rounded-full p-2 hover:bg-card/15" aria-label={t('assistant.fullPage')} title={t('assistant.fullPage')}>
              <Maximize2 className="h-4 w-4" />
            </Link>
            <button onClick={() => setOpen(false)} className="rounded-full p-2 hover:bg-card/15" aria-label={t('assistant.close')}>
              <X className="h-5 w-5" />
            </button>
          </div>
          <ChatConversation chat={chat} compact />
          <p className="bg-card px-4 pb-2 text-center text-[11px] text-brand-600">{t('assistant.disclaimer')}</p>
        </div>
      )}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={open ? t('assistant.close') : t('assistant.open')}
        title={open ? t('assistant.close') : t('assistant.open')}
        className="group fixed right-4 bottom-4 z-50 flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition hover:bg-primary/90 sm:right-6 sm:bottom-6 [&_svg]:size-5"
      >
        {open ? <X className="h-7 w-7" /> : <MessageCircleHeart className="h-7 w-7" />}
        {!open && !chat.messages.length && (
          <span className="pointer-events-none absolute right-full mr-3 hidden rounded-full bg-card px-3 py-1.5 text-sm font-semibold whitespace-nowrap text-brand-900 shadow-md group-hover:block">
            {t('assistant.open')}
          </span>
        )}
      </button>
    </>
  );
}
