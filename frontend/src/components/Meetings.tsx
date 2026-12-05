import { CalendarClock, Check, MapPin, Phone, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MeetingAction } from '../api/reportsApi';
import type { Meeting, MeetingPlace, MeetingProposal } from '../api/types';
import { Alert, Badge, Button, SelectInput, TextArea, TextInput, cx, formatDate } from './kit';

const PLACES: MeetingPlace[] = ['INSTITUTION_OFFICE', 'SURVIVOR_CHOICE', 'PHONE_CALL'];
const STATUS_TONE = { PROPOSED: 'accent', ACCEPTED: 'green', DECLINED: 'red', REPLACED: 'gray', CANCELLED: 'gray' } as const;

/** <input type="datetime-local"> value for "now + minutes", in local time. */
function localInput(minutesAhead: number) {
  const d = new Date(Date.now() + minutesAhead * 60_000);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export function MeetingForm({
  onSubmit,
  loading,
  error,
  officeAddress,
  submitLabel,
}: {
  onSubmit: (p: MeetingProposal) => Promise<boolean>;
  loading?: boolean;
  error?: string | null;
  officeAddress?: string | null;
  submitLabel: string;
}) {
  const { t } = useTranslation();
  const [when, setWhen] = useState('');
  const [place, setPlace] = useState<MeetingPlace>('INSTITUTION_OFFICE');
  const [detail, setDetail] = useState('');
  const [note, setNote] = useState('');
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!when) return;
        const ok = await onSubmit({
          startsAt: new Date(when).toISOString(),
          place,
          placeDetail: place === 'SURVIVOR_CHOICE' ? detail.trim() : undefined,
          note: note.trim() || undefined,
        });
        if (ok) {
          setWhen('');
          setDetail('');
          setNote('');
        }
      }}
    >
      <div className="grid gap-x-4 sm:grid-cols-2">
        <TextInput label={t('track.when')} type="datetime-local" min={localInput(30)} value={when} onChange={(e) => setWhen(e.target.value)} required />
        <SelectInput
          label={t('track.place')}
          value={place}
          onChange={(e) => setPlace(e.target.value as MeetingPlace)}
          options={PLACES.map((p) => ({ value: p, label: t(`track.places.${p}`) }))}
        />
      </div>
      {place === 'INSTITUTION_OFFICE' && officeAddress && <p className="-mt-2 mb-4 text-sm text-brand-600">{officeAddress}</p>}
      {place === 'SURVIVOR_CHOICE' && (
        <TextInput label={t('track.placeDetail')} hint={t('track.placeDetailHint')} value={detail} onChange={(e) => setDetail(e.target.value)} maxLength={300} required />
      )}
      <TextArea label={t('track.meetingNote')} rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} optional />
      {error && <Alert tone="error" className="mb-3">{error}</Alert>}
      <Button type="submit" size="sm" loading={loading} disabled={!when} icon={<CalendarClock className="h-4 w-4" />}>
        {submitLabel}
      </Button>
    </form>
  );
}

/**
 * Meetings for one report + institution. `me` is the side looking at it: the
 * other side's open proposals can be accepted or declined; agreed ones cancelled.
 */
export function MeetingList({
  meetings,
  me,
  otherName,
  officeAddress,
  onAction,
  busy,
}: {
  meetings: Meeting[];
  me: 'SURVIVOR' | 'INSTITUTION';
  otherName: string;
  officeAddress?: string | null;
  onAction: (meetingId: string, action: MeetingAction) => void;
  busy?: boolean;
}) {
  const { t } = useTranslation();
  if (!meetings.length) return <p className="text-sm text-brand-500">{t('track.noMeetings')}</p>;
  return (
    <ul className="space-y-3">
      {meetings.map((m) => {
        const mine = m.proposedBy === me;
        const open = m.status === 'PROPOSED';
        const faded = m.status === 'REPLACED' || m.status === 'CANCELLED' || m.status === 'DECLINED';
        const PlaceIcon = m.place === 'PHONE_CALL' ? Phone : MapPin;
        return (
          <li key={m.id} className={cx('rounded-xl border p-4', m.status === 'ACCEPTED' ? 'border-emerald-200 bg-emerald-50/50' : 'border-brand-100', faded && 'opacity-60')}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-brand-500">
                  {mine ? t('track.proposedByYou') : t('track.proposedByThem', { name: otherName })}
                </p>
                <p className="flex items-center gap-1.5 font-semibold text-brand-950">
                  <CalendarClock className="h-4 w-4 text-brand-500" aria-hidden /> {formatDate(m.startsAt, true)}
                </p>
                <p className="mt-0.5 flex items-start gap-1.5 text-sm text-brand-800">
                  <PlaceIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" aria-hidden />
                  <span>
                    {t(`track.places.${m.place}`)}
                    {m.place === 'INSTITUTION_OFFICE' && officeAddress ? ` · ${officeAddress}` : ''}
                    {m.placeDetail ? ` · ${m.placeDetail}` : ''}
                  </span>
                </p>
                {m.note && <p className="mt-1 text-sm whitespace-pre-wrap text-brand-700">{m.note}</p>}
              </div>
              <Badge tone={STATUS_TONE[m.status]}>{t(`track.meetingStatus.${m.status}`)}</Badge>
            </div>
            {(open || m.status === 'ACCEPTED') && (
              <div className="mt-3 flex flex-wrap gap-2">
                {open && !mine && (
                  <>
                    <Button size="sm" icon={<Check className="h-4 w-4" />} disabled={busy} onClick={() => onAction(m.id, 'accept')}>{t('track.accept')}</Button>
                    <Button size="sm" variant="secondary" icon={<X className="h-4 w-4" />} disabled={busy} onClick={() => onAction(m.id, 'decline')}>{t('track.decline')}</Button>
                  </>
                )}
                {(m.status === 'ACCEPTED' || (open && mine)) && (
                  <Button size="sm" variant="ghost" className="!text-sos-600" disabled={busy} onClick={() => onAction(m.id, 'cancel')}>{t('track.cancelMeeting')}</Button>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
