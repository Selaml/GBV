import { CheckCircle2, Clock, Coins, Globe, Languages, Mail, MapPin, Phone, ShieldCheck, Timer, Wifi } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useInstitutionQuery } from '../api/publicApi';
import { Badge, Button, Modal, Spinner } from './kit';

const LANG_LABEL: Record<string, string> = { en: 'English', am: 'አማርኛ', om: 'Afaan Oromoo', ti: 'ትግርኛ' };

function Row({ icon, children, href }: { icon: ReactNode; children: ReactNode; href?: string }) {
  const body = (
    <span className="flex items-start gap-2.5 text-sm text-brand-900">
      <span className="mt-0.5 text-brand-400">{icon}</span>
      <span>{children}</span>
    </span>
  );
  return href ? <a href={href} className="block hover:underline">{body}</a> : <div>{body}</div>;
}

/** Full profile of one institution: what they help with, what happens after a report, how to reach them. */
export function InstitutionProfile({ id, onChoose, chosen }: { id: string; onChoose?: () => void; chosen?: boolean }) {
  const { t } = useTranslation();
  const { data: i, isLoading } = useInstitutionQuery(id);
  if (isLoading || !i) return <Spinner />;
  return (
    <div className="space-y-6">
      <div>
        <div className="mb-2 flex flex-wrap gap-2">
          <Badge tone="brand">{t(`institutionType.${i.type}`)}</Badge>
          {i.isVerified && <Badge tone="green"><ShieldCheck className="h-3 w-3" /> {t('common.verified')}</Badge>}
          {i.acceptsReports && <Badge tone="lavender"><Wifi className="h-3 w-3" /> {t('directory.onlineReports')}</Badge>}
        </div>
        <p className="text-sm text-brand-700">{[i.city, i.region].filter(Boolean).join(', ')}</p>
        {i.description && <p className="mt-2 text-brand-900">{i.description}</p>}
      </div>

      {!!i.services.length && (
        <section>
          <h3 className="mb-2 text-sm font-semibold tracking-wide text-brand-600 uppercase">{t('institution.howWeHelp')}</h3>
          <ul className="space-y-1.5">
            {i.services.map((s) => (
              <li key={s} className="flex items-start gap-2 text-brand-900">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" aria-hidden /> {s}
              </li>
            ))}
          </ul>
        </section>
      )}

      {!!i.violenceTypes.length && (
        <section>
          <h3 className="mb-2 text-sm font-semibold tracking-wide text-brand-600 uppercase">{t('institution.casesWeHandle')}</h3>
          <div className="flex flex-wrap gap-1.5">
            {i.violenceTypes.map((v) => (
              <span key={v} className="rounded-full bg-sand px-3 py-1 text-sm text-brand-900">{t(`violence.${v}`)}</span>
            ))}
          </div>
        </section>
      )}

      {!!i.afterReportSteps.length && (
        <section className="rounded-xl bg-lavender-50 p-4">
          <h3 className="mb-3 text-sm font-semibold tracking-wide text-lavender-700 uppercase">{t('institution.afterReport')}</h3>
          <ol className="space-y-2">
            {i.afterReportSteps.map((s, n) => (
              <li key={n} className="flex items-start gap-3 text-sm text-brand-950">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-card text-xs font-semibold text-lavender-700">{n + 1}</span>
                <span className="pt-0.5">{s}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="grid gap-2 sm:grid-cols-2">
        {!!i.languages.length && <Row icon={<Languages className="h-4 w-4" />}>{i.languages.map((l) => LANG_LABEL[l] ?? l).join(', ')}</Row>}
        {i.workingHours && <Row icon={<Clock className="h-4 w-4" />}>{i.workingHours}</Row>}
        {i.cost && <Row icon={<Coins className="h-4 w-4" />}>{i.cost}</Row>}
        {i.typicalReplyHours != null && <Row icon={<Timer className="h-4 w-4" />}>{i.typicalReplyHours < 24 ? t('institution.replyHours', { n: i.typicalReplyHours }) : t('institution.replyDays', { n: Math.round(i.typicalReplyHours / 24) })}</Row>}
        {i.phone && <Row icon={<Phone className="h-4 w-4" />} href={`tel:${i.phone}`}>{i.phone}</Row>}
        {i.hotline && <Row icon={<Phone className="h-4 w-4" />} href={`tel:${i.hotline}`}>{t('institution.hotline')} {i.hotline}</Row>}
        {i.email && <Row icon={<Mail className="h-4 w-4" />} href={`mailto:${i.email}`}>{i.email}</Row>}
        {i.website && <Row icon={<Globe className="h-4 w-4" />} href={i.website}>{i.website}</Row>}
        {i.address && <Row icon={<MapPin className="h-4 w-4" />}>{i.address}</Row>}
      </section>

      {onChoose && (
        <Button className="w-full" variant={chosen ? 'secondary' : 'primary'} onClick={onChoose}>
          {chosen ? t('institution.chosen') : t('institution.choose')}
        </Button>
      )}
    </div>
  );
}

/** "See details" link that opens the profile in a window. */
export function InstitutionDetailsButton({
  id,
  name,
  onChoose,
  chosen,
  className,
}: {
  id: string;
  name: string;
  onChoose?: () => void;
  chosen?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
        className={className ?? 'text-sm font-semibold text-brand-600 underline hover:text-brand-800'}
      >
        {t('institution.seeDetails')}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={name} wide>
        {open && (
          <InstitutionProfile
            id={id}
            chosen={chosen}
            onChoose={
              onChoose
                ? () => {
                    onChoose();
                    setOpen(false);
                  }
                : undefined
            }
          />
        )}
      </Modal>
    </>
  );
}
