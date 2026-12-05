import { AlertOctagon, ArrowLeft, Ban, CheckCircle2, Clock, FileSearch, Phone, Scale, Send } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { useGuidanceListQuery, useGuidanceQuery } from '../../api/publicApi';
import { VIOLENCE_TYPES, type ViolenceType } from '../../api/types';
import { useSession } from '../../app/hooks';
import { Alert, ButtonLink, EmptyState, PageHeader, Spinner, formatDate } from '../../components/kit';

export function GuidanceListPage() {
  const { t } = useTranslation();
  const { language } = useSession();
  const { data, isLoading } = useGuidanceListQuery(language);
  return (
    <div className="container-page py-12">
      <PageHeader title={t('guidance.title')} subtitle={t('guidance.subtitle')} />
      {isLoading ? (
        <Spinner />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {VIOLENCE_TYPES.map((v) => {
            const g = data?.find((x) => x.category === v);
            return (
              <Link key={v} to={`/guidance/${v}`} className="card transition hover:-translate-y-0.5 hover:shadow-md">
                <h2 className="text-xl">{t(`violence.${v}`)}</h2>
                <p className="mt-2 line-clamp-3 text-sm text-brand-700">{g?.summary ?? '—'}</p>
                {!!g?.urgentSteps.length && (
                  <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-accent-600">
                    <Clock className="h-3.5 w-3.5" /> {t('guidance.urgent')}
                  </p>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Section({ title, icon, items, tone }: { title: string; icon: ReactNode; items: string[]; tone?: 'urgent' | 'dont' }) {
  if (!items.length) return null;
  const box =
    tone === 'urgent'
      ? 'border-primary bg-lavender-50'
      : tone === 'dont'
        ? 'border-red-100 bg-sos-50/50'
        : 'border-brand-100 bg-card';
  return (
    <section className={`rounded-xl border p-6 ${box}`}>
      <h2 className="mb-4 flex items-center gap-2 text-xl">
        {icon} {title}
      </h2>
      <ul className="space-y-3">
        {items.map((it, i) => (
          <li key={i} className="flex gap-3">
            <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-brand-400" />
            <span>{it}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function GuidanceDetailPage() {
  const { t } = useTranslation();
  const { category } = useParams<{ category: ViolenceType }>();
  const { language } = useSession();
  const { data: g, isLoading, isError } = useGuidanceQuery(
    { category: category as ViolenceType, language },
    { skip: !category },
  );

  if (isLoading) return <Spinner />;
  if (isError || !g)
    return (
      <div className="container-page py-12">
        <EmptyState title={t('common.empty')} />
      </div>
    );

  return (
    <div className="container-page py-10">
      <Link to="/guidance" className="mb-6 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-900">
        <ArrowLeft className="h-4 w-4" /> {t('guidance.title')}
      </Link>
      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <div>
            <p className="mb-2 text-xs font-semibold tracking-widest text-accent-600 uppercase">{t(`violence.${g.category}`)}</p>
            <h1 className="text-3xl">{g.title}</h1>
            <p className="mt-4 text-lg text-brand-800">{g.summary}</p>
            <p className="mt-3 text-sm text-brand-500">
              {g.lastReviewedAt ? t('guidance.reviewed', { date: formatDate(g.lastReviewedAt) }) : t('guidance.notReviewed')}
            </p>
          </div>
          {g.isFallback && <Alert tone="info">{t('guidance.fallback')}</Alert>}
          <Section tone="urgent" title={t('guidance.urgent')} icon={<AlertOctagon className="h-5 w-5 text-accent-600" />} items={g.urgentSteps} />
          <Section title={t('guidance.whatToDo')} icon={<CheckCircle2 className="h-5 w-5 text-emerald-600" />} items={g.whatToDo} />
          <Section tone="dont" title={t('guidance.whatNotToDo')} icon={<Ban className="h-5 w-5 text-red-600" />} items={g.whatNotToDo} />
          <Section title={t('guidance.evidence')} icon={<FileSearch className="h-5 w-5 text-brand-600" />} items={g.evidenceTips} />
          <Section title={t('guidance.rights')} icon={<Scale className="h-5 w-5 text-brand-600" />} items={g.rights} />
        </div>
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="card">
            <h2 className="mb-2 flex items-center gap-2 text-lg">
              <Phone className="h-5 w-5 text-accent-600" /> {t('guidance.whoToContact')}
            </h2>
            <p className="text-sm text-brand-800">{g.whoToContact}</p>
          </div>
          <div className="card space-y-3">
            <ButtonLink to={`/report?type=${g.category}`} variant="accent" className="w-full" icon={<Send className="h-4 w-4" />}>
              {t('guidance.reportThis')}
            </ButtonLink>
            <ButtonLink to={`/directory?type=${g.category}`} variant="secondary" className="w-full">
              {t('guidance.findHelp')}
            </ButtonLink>
            <ButtonLink to="/therapy" variant="ghost" className="w-full">
              {t('home.ctaTalk')}
            </ButtonLink>
          </div>
        </aside>
      </div>
    </div>
  );
}
