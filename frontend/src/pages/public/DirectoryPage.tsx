import { Building2, Clock, Globe, HeartPulse, Mail, MapPin, Phone, ShieldCheck, Wifi } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useInstitutionsQuery, useSupportServicesQuery } from '../../api/publicApi';
import {
  INSTITUTION_TYPES,
  SUPPORT_SERVICE_TYPES,
  VIOLENCE_TYPES,
  type Institution,
  type InstitutionType,
  type SupportService,
  type SupportServiceType,
  type ViolenceType,
} from '../../api/types';
import { InstitutionDetailsButton } from '../../components/InstitutionProfile';
import { Alert, Badge, Checkbox, EmptyState, PageHeader, Spinner, Tabs, formatDate } from '../../components/kit';

export function ContactLine({ icon, children, href }: { icon: React.ReactNode; children: React.ReactNode; href?: string }) {
  const content = (
    <span className="inline-flex items-start gap-2 text-sm text-brand-800">
      <span className="mt-0.5 text-brand-500">{icon}</span>
      <span>{children}</span>
    </span>
  );
  return href ? (
    <a href={href} className="block hover:text-brand-950 hover:underline">
      {content}
    </a>
  ) : (
    <div>{content}</div>
  );
}

export function InstitutionCard({ i, footer }: { i: Institution; footer?: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <article className="card flex flex-col">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Badge tone="brand">{t(`institutionType.${i.type}`)}</Badge>
        {i.isVerified && (
          <Badge tone="green">
            <ShieldCheck className="h-3 w-3" /> {t('common.verified')}
          </Badge>
        )}
        {i.acceptsReports && (
          <Badge tone="accent">
            <Wifi className="h-3 w-3" /> {t('directory.onlineReports')}
          </Badge>
        )}
      </div>
      <h3 className="text-lg">{i.name}</h3>
      {i.description && <p className="mt-1 text-sm text-brand-700">{i.description}</p>}
      <div className="mt-3 space-y-1.5">
        <ContactLine icon={<MapPin className="h-4 w-4" />}>
          {[i.address, i.city, i.region].filter(Boolean).join(', ')}
        </ContactLine>
        {i.phone && <ContactLine icon={<Phone className="h-4 w-4" />} href={`tel:${i.phone}`}>{i.phone}</ContactLine>}
        {i.hotline && <ContactLine icon={<Phone className="h-4 w-4" />} href={`tel:${i.hotline}`}>Hotline {i.hotline}</ContactLine>}
        {i.email && <ContactLine icon={<Mail className="h-4 w-4" />} href={`mailto:${i.email}`}>{i.email}</ContactLine>}
        {i.website && <ContactLine icon={<Globe className="h-4 w-4" />} href={i.website}>{i.website}</ContactLine>}
        {i.workingHours && <ContactLine icon={<Clock className="h-4 w-4" />}>{i.workingHours}</ContactLine>}
      </div>
      {!!i.services.length && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {i.services.map((s) => (
            <span key={s} className="rounded-lg bg-brand-50 px-2 py-0.5 text-xs text-brand-700">{s}</span>
          ))}
        </div>
      )}
      {i.lastCheckedAt && <p className="mt-auto pt-3 text-xs text-brand-500">{t('common.lastChecked', { date: formatDate(i.lastCheckedAt) })}</p>}
      {footer}
    </article>
  );
}

function ServiceCard({ s }: { s: SupportService }) {
  const { t } = useTranslation();
  const mapUrl = s.latitude && s.longitude ? `https://www.openstreetmap.org/?mlat=${s.latitude}&mlon=${s.longitude}#map=17/${s.latitude}/${s.longitude}` : null;
  return (
    <article className="card flex flex-col">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Badge tone="brand">{t(`serviceType.${s.type}`)}</Badge>
        {s.postRapeCare && (
          <Badge tone="accent">
            <HeartPulse className="h-3 w-3" /> {t('directory.postRapeCare')}
          </Badge>
        )}
        {s.isFree && <Badge tone="green">{t('common.free')}</Badge>}
      </div>
      <h3 className="text-lg">{s.name}</h3>
      {s.description && <p className="mt-1 text-sm text-brand-700">{s.description}</p>}
      <div className="mt-3 space-y-1.5">
        {s.type === 'SHELTER' ? (
          <p className="rounded-lg bg-brand-50 p-2 text-sm text-brand-700">{t('directory.shelterNote')}</p>
        ) : (
          <ContactLine icon={<MapPin className="h-4 w-4" />}>{[s.address, s.city, s.region].filter(Boolean).join(', ')}</ContactLine>
        )}
        {s.phone && <ContactLine icon={<Phone className="h-4 w-4" />} href={`tel:${s.phone}`}>{s.phone}</ContactLine>}
        {s.openingHours && <ContactLine icon={<Clock className="h-4 w-4" />}>{s.openingHours}</ContactLine>}
        {mapUrl && (
          <a href={mapUrl} target="_blank" rel="noreferrer noopener" className="text-sm font-semibold text-brand-700 underline">
            {t('directory.map')}
          </a>
        )}
      </div>
      {!!s.services.length && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {s.services.map((x) => (
            <span key={x} className="rounded-lg bg-brand-50 px-2 py-0.5 text-xs text-brand-700">{x}</span>
          ))}
        </div>
      )}
      {s.lastCheckedAt && <p className="mt-auto pt-3 text-xs text-brand-500">{t('common.lastChecked', { date: formatDate(s.lastCheckedAt) })}</p>}
    </article>
  );
}

export default function DirectoryPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<'institutions' | 'services'>('institutions');
  const [region, setRegion] = useState('');
  const [city, setCity] = useState('');
  const [instType, setInstType] = useState<InstitutionType | ''>('');
  const [violenceType, setViolenceType] = useState<ViolenceType | ''>((params.get('type') as ViolenceType) ?? '');
  const [svcType, setSvcType] = useState<SupportServiceType | ''>('');
  const [postRapeCare, setPostRapeCare] = useState(false);

  const inst = useInstitutionsQuery({ region, city, type: instType, violenceType, limit: 60 }, { skip: tab !== 'institutions' });
  const svc = useSupportServicesQuery({ region, city, type: svcType, postRapeCare, limit: 60 }, { skip: tab !== 'services' });

  return (
    <div className="container-page py-12">
      <PageHeader title={t('directory.title')} subtitle={t('directory.subtitle')} />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'institutions', label: <span className="inline-flex items-center gap-1.5"><Building2 className="h-4 w-4" />{t('directory.institutions')}</span> },
          { value: 'services', label: <span className="inline-flex items-center gap-1.5"><HeartPulse className="h-4 w-4" />{t('directory.services')}</span> },
        ]}
      />
      <div className="card mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input className="input" placeholder={t('directory.filterRegion')} value={region} onChange={(e) => setRegion(e.target.value)} aria-label={t('directory.filterRegion')} />
        <input className="input" placeholder={t('directory.filterCity')} value={city} onChange={(e) => setCity(e.target.value)} aria-label={t('directory.filterCity')} />
        {tab === 'institutions' ? (
          <>
            <select className="input" value={instType} onChange={(e) => setInstType(e.target.value as InstitutionType | '')} aria-label={t('directory.filterType')}>
              <option value="">{t('directory.filterType')}: {t('common.all')}</option>
              {INSTITUTION_TYPES.map((x) => <option key={x} value={x}>{t(`institutionType.${x}`)}</option>)}
            </select>
            <select className="input" value={violenceType} onChange={(e) => setViolenceType(e.target.value as ViolenceType | '')} aria-label="Situation">
              <option value="">{t('common.all')}</option>
              {VIOLENCE_TYPES.map((x) => <option key={x} value={x}>{t(`violence.${x}`)}</option>)}
            </select>
          </>
        ) : (
          <>
            <select className="input" value={svcType} onChange={(e) => setSvcType(e.target.value as SupportServiceType | '')} aria-label={t('directory.filterType')}>
              <option value="">{t('directory.filterType')}: {t('common.all')}</option>
              {SUPPORT_SERVICE_TYPES.map((x) => <option key={x} value={x}>{t(`serviceType.${x}`)}</option>)}
            </select>
            <Checkbox checked={postRapeCare} onChange={setPostRapeCare} label={t('directory.postRapeCare')} />
          </>
        )}
      </div>

      {tab === 'institutions' &&
        (inst.isLoading ? (
          <Spinner />
        ) : inst.data?.items.length ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {inst.data.items.map((i) => (
              <InstitutionCard key={i.id} i={i} footer={<InstitutionDetailsButton id={i.id} name={i.name} />} />
            ))}
          </div>
        ) : (
          <EmptyState title={t('directory.noResults')} />
        ))}

      {tab === 'services' && (
        <>
          {svcType === 'SHELTER' && <Alert className="mb-4">{t('directory.shelterNote')}</Alert>}
          {svc.isLoading ? (
            <Spinner />
          ) : svc.data?.items.length ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {svc.data.items.map((s) => <ServiceCard key={s.id} s={s} />)}
            </div>
          ) : (
            <EmptyState title={t('directory.noResults')} />
          )}
        </>
      )}
    </div>
  );
}
