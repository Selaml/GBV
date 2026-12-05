import { Bot, RotateCcw, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ChatConversation, useAssistantChat } from '../../components/Chat';
import { Button, PageHeader } from '../../components/kit';

/** Full-page version of the chat. The conversation lives in memory only. */
export default function AssistantPage() {
  const { t } = useTranslation();
  const chat = useAssistantChat();
  return (
    <div className="container-page max-w-3xl py-12">
      <PageHeader
        title={t('assistant.title')}
        subtitle={t('assistant.subtitle')}
        actions={
          chat.messages.length ? (
            <Button variant="secondary" size="sm" icon={<RotateCcw className="h-4 w-4" />} onClick={chat.reset}>{t('assistant.newChat')}</Button>
          ) : undefined
        }
      />
      <div className="card flex h-[70vh] min-h-[480px] flex-col overflow-hidden !p-0">
        <div className="flex items-center gap-3 border-b border-brand-100 px-5 py-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-muted text-foreground">
            <Bot className="h-5 w-5" aria-hidden />
          </span>
          <p className="text-sm text-brand-700">{t('assistant.privateNote')}</p>
        </div>
        <ChatConversation chat={chat} />
      </div>
      <p className="mt-4 flex items-start gap-2 text-sm text-brand-700">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-lavender-500" aria-hidden /> {t('assistant.disclaimer')}
      </p>
    </div>
  );
}
