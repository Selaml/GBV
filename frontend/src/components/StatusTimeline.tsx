import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { REPORT_STATUSES, type ReportStatus, type TimelineEvent } from '../api/types';
import { Badge, cx, formatDate } from './kit';

const TONE: Record<ReportStatus, 'gray' | 'blue' | 'brand' | 'accent' | 'green'> = {
  SUBMITTED: 'gray',
  RECEIVED: 'blue',
  VERIFIED: 'brand',
  IN_PROGRESS: 'accent',
  CLOSED: 'green',
};

export function StatusBadge({ status }: { status: ReportStatus }) {
  const { t } = useTranslation();
  return <Badge tone={TONE[status]}>{t(`status.${status}`)}</Badge>;
}

/** Stepper showing where a report is, followed by the dated history with notes. */
export function StatusTimeline({ status, events }: { status: ReportStatus; events: TimelineEvent[] }) {
  const { t } = useTranslation();
  const current = REPORT_STATUSES.indexOf(status);
  return (
    <div>
      <ol className="mb-6 grid grid-cols-5 gap-1" aria-label="Progress">
        {REPORT_STATUSES.map((s, i) => (
          <li key={s} className="flex flex-col items-center text-center">
            <span
              className={cx(
                'flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-semibold',
                i < current && 'border-brand-700 bg-primary text-primary-foreground',
                i === current && 'border-primary bg-primary text-primary-foreground',
                i > current && 'border-brand-200 bg-card text-brand-300',
              )}
              aria-current={i === current ? 'step' : undefined}
            >
              {i < current ? <Check className="h-4 w-4" /> : i + 1}
            </span>
            <span className={cx('mt-1.5 text-[11px] leading-tight sm:text-xs', i <= current ? 'font-semibold text-brand-900' : 'text-brand-400')}>
              {t(`status.${s}`)}
            </span>
          </li>
        ))}
      </ol>
      <p className="mb-4 rounded-xl bg-brand-50 p-3 text-sm text-brand-800">{t(`statusHelp.${status}`)}</p>
      <ul className="space-y-3 border-l-2 border-brand-100 pl-4">
        {[...events].reverse().map((e) => (
          <li key={e.id} className="relative">
            <span className="absolute top-1.5 -left-[23px] h-3 w-3 rounded-full border-2 border-white bg-brand-500" />
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={e.status} />
              <span className="text-xs text-brand-500">{formatDate(e.createdAt, true)}</span>
            </div>
            {e.note && <p className="mt-1 text-sm text-brand-800">{e.note}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
