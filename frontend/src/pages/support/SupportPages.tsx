import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Gift,
  HandCoins,
  HandHeart,
  HeartHandshake,
  Hospital,
  Home,
  PiggyBank,
  Scale,
  Stethoscope,
  Ticket,
  Upload,
  Users,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { errorMessage } from '../../api/baseApi';
import { useApplySupportMutation, useContributeMutation, useFundQuery, useMyApplicationsQuery, useUploadApplicationDocumentMutation } from '../../api/communityApi';
import { FUND_PURPOSES, HELP_NEEDS, useImpactQuery, useMyHelpQuery, type FundPurpose, type HelpCategory, type HelpNeed, type MyVoucher } from '../../api/helpApi';
import { DONATION_CATEGORIES, PAYMENT_METHODS, type DonationCategory, type DonationStatus } from '../../api/types';
import { useSession } from '../../app/hooks';
import { Captcha, type CaptchaValue } from '../../components/Captcha';
import { Alert, Badge, Button, ButtonLink, EmptyState, Modal, PageHeader, SelectInput, Spinner, StatCard, TextArea, TextInput, cx, formatDate, formatMoney } from '../../components/kit';

const STATUS_TONE: Record<DonationStatus, 'gray' | 'blue' | 'brand' | 'red' | 'green' | 'accent'> = {
  SUBMITTED: 'gray',
  ASSIGNED: 'blue',
  VERIFIED: 'brand',
  NOT_VERIFIED: 'red',
  APPROVED: 'accent',
  REJECTED: 'red',
  PAID: 'green',
};

export const NEED_ICON: Record<HelpNeed | HelpCategory, typeof Stethoscope> = {
  THERAPY: Stethoscope,
  MEDICAL: Hospital,
  SHELTER: Home,
  LEGAL: Scale,
  MONEY: HandCoins,
  OTHER: Gift,
};

function GiveModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const { token } = useSession();
  const [purpose, setPurpose] = useState<FundPurpose>('GENERAL');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('TELEBIRR');
  const [donorName, setDonorName] = useState('');
  const [reference, setReference] = useState('');
  const [captcha, setCaptcha] = useState<CaptchaValue>({});
  const [give, { isLoading, error, isSuccess, reset }] = useContributeMutation();
  return (
    <Modal open={open} onClose={() => { reset(); onClose(); }} title={t('support.give')}>
      {isSuccess ? (
        <Alert tone="success">{t('support.thanks')}</Alert>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); void give({ purpose, amount: Number(amount), method, donorName: donorName || undefined, reference: reference || undefined, ...(token ? {} : captcha) }); }}>
          <SelectInput label={t('support.purpose')} value={purpose} onChange={(e) => setPurpose(e.target.value as FundPurpose)} options={FUND_PURPOSES.map((p) => ({ value: p, label: t(`support.purposes.${p}`) }))} />
          <TextInput label={t('support.amount')} type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} required />
          <SelectInput label={t('support.method')} value={method} onChange={(e) => setMethod(e.target.value)} options={PAYMENT_METHODS.map((m) => ({ value: m, label: m.replace('_', ' ') }))} />
          <TextInput label={t('support.reference')} value={reference} onChange={(e) => setReference(e.target.value)} optional />
          <TextInput label={t('support.donorName')} value={donorName} onChange={(e) => setDonorName(e.target.value)} />
          <Alert className="mb-4">{t('support.paymentNote')}</Alert>
          {!token && <Captcha value={captcha} onChange={setCaptcha} />}
          {error && <Alert tone="error" className="mb-3">{errorMessage(error)}</Alert>}
          <Button type="submit" className="w-full" loading={isLoading}>{t('common.submit')}</Button>
        </form>
      )}
    </Modal>
  );
}

function ImpactCard({ icon, value, label, tone }: { icon: ReactNode; value: ReactNode; label: string; tone: string }) {
  return (
    <div className="rounded-xl bg-card p-5 shadow-soft">
      <span className={cx('mb-3 flex h-11 w-11 items-center justify-center rounded-full', tone)}>{icon}</span>
      <p className="text-2xl font-semibold text-brand-950">{value}</p>
      <p className="text-sm text-brand-700">{label}</p>
    </div>
  );
}

export function SupportPage() {
  const { t } = useTranslation();
  const { token } = useSession();
  const { data, isLoading } = useFundQuery();
  const { data: impact } = useImpactQuery();
  const [giving, setGiving] = useState(false);
  const vouchers = (c: HelpCategory) => impact?.vouchers.find((v) => v.category === c)?.issued ?? 0;
  const freeSessions = (impact?.freeTherapySessions.donatedTime ?? 0) + (impact?.freeTherapySessions.therapyFund ?? 0);
  return (
    <div className="container-page py-12">
      <PageHeader title={t('support.title')} subtitle={t('support.subtitle')} />

      <div className="mb-10 grid gap-4 md:grid-cols-3">
        <div className="card">
          <HandHeart className="mb-3 size-5 text-muted-foreground" aria-hidden />
          <h2 className="text-xl">{t('support.askTitle')}</h2>
          <p className="mt-1 mb-4 text-sm text-brand-800">{t('support.askText')}</p>
          <ButtonLink to={token ? '/support/apply' : '/login'} state={{ from: '/support/apply' }} variant="accent">{t('support.apply')}</ButtonLink>
        </div>
        <div className="card">
          <HandCoins className="mb-3 size-5 text-muted-foreground" aria-hidden />
          <h2 className="text-xl">{t('support.giveTitle')}</h2>
          <p className="mt-1 mb-4 text-sm text-brand-800">{t('support.giveText')}</p>
          <Button onClick={() => setGiving(true)}>{t('support.give')}</Button>
        </div>
        <div className="card">
          <HeartHandshake className="mb-3 size-5 text-muted-foreground" aria-hidden />
          <h2 className="text-xl">{t('support.offerTitle')}</h2>
          <p className="mt-1 mb-4 text-sm text-brand-800">{t('support.offerText')}</p>
          <ButtonLink to="/offer-help" variant="secondary">{t('support.offerButton')}</ButtonLink>
        </div>
      </div>

      {impact && (
        <section className="mb-10">
          <h2 className="mb-1 text-2xl">{t('support.thisMonth')}</h2>
          <p className="mb-5 text-sm text-brand-700">{t('support.thisMonthText')}</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <ImpactCard icon={<Stethoscope className="h-5 w-5" />} tone="border border-border bg-muted text-foreground" value={freeSessions} label={t('support.impact.therapy')} />
            <ImpactCard icon={<Hospital className="h-5 w-5" />} tone="border border-border bg-muted text-foreground" value={vouchers('MEDICAL')} label={t('support.impact.medical')} />
            <ImpactCard icon={<Home className="h-5 w-5" />} tone="border border-border bg-muted text-foreground" value={vouchers('SHELTER')} label={t('support.impact.shelter')} />
            <ImpactCard icon={<Scale className="h-5 w-5" />} tone="bg-sand text-brand-700" value={vouchers('LEGAL')} label={t('support.impact.legal')} />
            <ImpactCard icon={<PiggyBank className="h-5 w-5" />} tone="border border-border bg-muted text-foreground" value={formatMoney(impact.therapyFundBalance)} label={t('support.impact.therapyFund')} />
          </div>
          <p className="mt-3 text-sm text-brand-700">
            {t('support.impact.split', { time: impact.freeTherapySessions.donatedTime, fund: impact.freeTherapySessions.therapyFund })} · {t('support.impact.offers', { n: impact.activeOffers })}
          </p>
        </section>
      )}

      {isLoading || !data ? <Spinner /> : (
        <>
          <h2 className="mb-4 text-2xl">{t('support.fundTitle')}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label={t('support.received')} value={formatMoney(data.received)} icon={<ArrowDownLeft />} />
            <StatCard label={t('support.disbursed')} value={formatMoney(data.disbursed)} icon={<ArrowUpRight />} tone="accent" />
            <StatCard label={t('support.balance')} value={formatMoney(data.balance)} icon={<PiggyBank />} />
            <StatCard label={t('support.supported')} value={data.peopleSupported} icon={<Users />} tone="accent" />
          </div>
          <div className="card mt-6">
            <h3 className="mb-3 text-lg">{t('support.recent')}</h3>
            {!data.recent.length ? <p className="text-sm text-brand-500">{t('common.empty')}</p> : (
              <ul className="divide-y divide-brand-100 text-sm">
                {data.recent.map((r, i) => (
                  <li key={i} className="flex items-center gap-3 py-2">
                    {r.direction === 'IN' ? <ArrowDownLeft className="h-4 w-4 text-brand-500" /> : <ArrowUpRight className="h-4 w-4 text-accent-600" />}
                    <span className="flex-1">
                      {r.direction === 'IN' ? t('support.giftFrom', { donor: r.donor }) : t('support.paidOut')}
                      {r.purpose && r.purpose !== 'GENERAL' && <span className="ml-2 text-brand-600">· {t(`support.purposes.${r.purpose}`)}</span>}
                    </span>
                    <span className="font-semibold">{formatMoney(r.amount)}</span>
                    <span className="text-brand-500">{formatDate(r.date)}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-brand-600">{t('support.fundNote')}</p>
          </div>
        </>
      )}
      <GiveModal open={giving} onClose={() => setGiving(false)} />
    </div>
  );
}

/** "Ask for help": one request for therapy, medical care, a safe place, legal help and/or money. */
export function ApplySupportPage() {
  const { t } = useTranslation();
  const [needs, setNeeds] = useState<HelpNeed[]>([]);
  const [area, setArea] = useState('');
  const [category, setCategory] = useState<DonationCategory>('MEDICAL');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [payee, setPayee] = useState('');
  const [region, setRegion] = useState('');
  const [apply, { isLoading, error, isSuccess }] = useApplySupportMutation();
  const money = needs.includes('MONEY');
  const toggle = (n: HelpNeed) => setNeeds((x) => (x.includes(n) ? x.filter((y) => y !== n) : [...x, n]));
  if (isSuccess)
    return (
      <div className="container-page max-w-xl py-16">
        <Alert tone="success" title={t('support.applied')} />
        <ButtonLink to="/my/support" className="mt-4">{t('support.myApplications')}</ButtonLink>
      </div>
    );
  return (
    <div className="container-page max-w-2xl py-12">
      <PageHeader title={t('support.apply')} subtitle={t('support.applySubtitle')} />
      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          void apply({
            needs,
            preferredArea: area || undefined,
            reason,
            region: region || undefined,
            ...(money ? { category, amountRequested: Number(amount), payeeDetails: payee || undefined } : {}),
          });
        }}
      >
        <p className="label">{t('support.whatNeed')}</p>
        <div className="mb-5 grid gap-2 sm:grid-cols-2">
          {HELP_NEEDS.map((n) => {
            const Icon = NEED_ICON[n];
            const on = needs.includes(n);
            return (
              <button
                key={n}
                type="button"
                onClick={() => toggle(n)}
                aria-pressed={on}
                className={cx('flex items-start gap-3 rounded-xl border-2 p-4 text-left transition', on ? 'border-brand-400 bg-brand-50' : 'border-brand-100 hover:border-brand-200')}
              >
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" aria-hidden />
                <span>
                  <span className="block font-semibold text-brand-950">{t(`support.needs.${n}`)}</span>
                  <span className="block text-xs text-brand-600">{t(`support.needsHint.${n}`)}</span>
                </span>
                {on && <CheckCircle2 className="ml-auto h-5 w-5 shrink-0 text-brand-500" aria-hidden />}
              </button>
            );
          })}
        </div>
        <TextInput label={t('support.preferredArea')} hint={t('support.preferredAreaHint')} value={area} onChange={(e) => setArea(e.target.value)} maxLength={120} optional />
        {money && (
          <div className="mb-4 rounded-xl bg-sand p-4">
            <div className="grid gap-x-4 sm:grid-cols-2">
              <SelectInput label={t('support.category')} value={category} onChange={(e) => setCategory(e.target.value as DonationCategory)} options={DONATION_CATEGORIES.map((c) => ({ value: c, label: t(`support.categories.${c}`) }))} />
              <TextInput label={t('support.amount')} type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
            <TextInput label={t('support.payee')} value={payee} onChange={(e) => setPayee(e.target.value)} optional />
          </div>
        )}
        <TextArea label={t('support.reason')} hint={t('support.reasonHint')} rows={5} value={reason} onChange={(e) => setReason(e.target.value)} required minLength={20} maxLength={4000} />
        <TextInput label={t('common.region')} value={region} onChange={(e) => setRegion(e.target.value)} optional />
        {error && <Alert tone="error" className="mb-3">{errorMessage(error)}</Alert>}
        <Button type="submit" loading={isLoading} disabled={!needs.length}>{t('common.submit')}</Button>
      </form>
    </div>
  );
}

function VoucherCard({ v }: { v: MyVoucher }) {
  const { t } = useTranslation();
  const Icon = NEED_ICON[v.offer.category];
  const used = v.status === 'USED';
  return (
    <div className={cx('rounded-xl border-2 border-dashed p-5', used ? 'border-brand-100 bg-card opacity-70' : 'border-lavender-300 bg-lavender-50')}>
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-card text-lavender-600"><Icon className="h-5 w-5" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-brand-950">{v.offer.title}</p>
          <p className="text-sm text-brand-700">{v.offer.orgName}{v.offer.city ? ` · ${v.offer.city}` : ''}</p>
        </div>
        <Badge tone={used ? 'gray' : 'green'}>{used ? t('support.voucherUsed', { date: formatDate(v.usedAt) }) : t('support.voucherReady')}</Badge>
      </div>
      {!used && (
        <>
          <p className="mt-4 text-xs font-semibold tracking-wide text-brand-600 uppercase">{t('support.voucherCode')}</p>
          <p className="font-mono text-2xl font-semibold tracking-widest text-brand-950">{v.code}</p>
          <p className="mt-3 text-sm text-brand-800">
            {v.offer.category === 'SHELTER' ? t('support.voucherShelter') : t('support.voucherHow')}
          </p>
          {v.offer.address && <p className="mt-1 flex items-center gap-1.5 text-sm text-brand-800"><Building2 className="h-4 w-4" aria-hidden /> {v.offer.address}</p>}
          {v.offer.validUntil && <p className="mt-1 text-xs text-brand-600">{t('support.validUntil', { date: formatDate(v.offer.validUntil) })}</p>}
        </>
      )}
    </div>
  );
}

/** My space → Support: free therapy left, vouchers, and requests. */
export function MySupportPage() {
  const { t } = useTranslation();
  const { data, isLoading } = useMyApplicationsQuery();
  const { data: help } = useMyHelpQuery();
  const [upload, uploadState] = useUploadApplicationDocumentMutation();
  return (
    <div className="space-y-8">

      {help && (help.therapy.sessionsLeft > 0 || help.therapy.groupAccess) && (
        <section className="flex flex-wrap items-center gap-4 rounded-xl bg-brand-50 p-5">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-card text-brand-600"><Stethoscope className="h-6 w-6" aria-hidden /></span>
          <div className="flex-1">
            <p className="font-semibold text-brand-950">{t('support.freeTherapyTitle')}</p>
            <p className="text-sm text-brand-800">
              {help.therapy.sessionsLeft > 0 && t('support.freeSessionsLeft', { n: help.therapy.sessionsLeft })}
              {help.therapy.sessionsLeft > 0 && help.therapy.groupAccess && ' · '}
              {help.therapy.groupAccess && t('support.freeGroups')}
            </p>
          </div>
          <ButtonLink to="/therapy" size="sm">{t('therapy.book')}</ButtonLink>
        </section>
      )}

      {!!help?.vouchers.length && (
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-xl"><Ticket className="h-5 w-5" aria-hidden /> {t('support.myVouchers')}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {help.vouchers.map((v) => <VoucherCard key={v.id} v={v} />)}
          </div>
        </section>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-base">{t('support.myApplications')}</h2>
          <ButtonLink to="/support/apply" size="sm">{t('support.apply')}</ButtonLink>
        </div>
        {uploadState.error && <Alert tone="error" className="mb-4">{errorMessage(uploadState.error)}</Alert>}
        {isLoading ? <Spinner /> : !data?.length ? <EmptyState icon={<HandHeart />} title={t('support.emptyTitle')}>{t('support.emptyText')}</EmptyState> : (
          <div className="space-y-4">
            {data.map((a) => (
              <div key={a.id} className="card">
                <div className="flex flex-wrap items-center gap-2">
                  {(a.needs ?? ['MONEY']).map((n) => <Badge key={n} tone="lavender">{t(`support.needs.${n}`)}</Badge>)}
                  {(a.needs ?? ['MONEY']).includes('MONEY') && <span className="font-semibold text-brand-950">{t(`support.categories.${a.category}`)} · {formatMoney(a.amountApproved ?? a.amountRequested)}</span>}
                  <Badge tone={STATUS_TONE[a.status]}>{t(`support.statuses.${a.status}`)}</Badge>
                  {a.institutionVerified && <Badge tone="green">{t('support.reportVerified')}</Badge>}
                  <span className="ml-auto text-sm text-brand-500">{formatDate(a.createdAt)}</span>
                </div>
                <p className="mt-2 text-sm text-brand-700">{a.reason}</p>
                {a.decisionReason && <Alert className="mt-3">{a.decisionReason}</Alert>}
                {!!a.documents?.length && <p className="mt-2 text-sm text-brand-600">{t('support.documents')}: {a.documents.map((d) => d.originalName).join(', ')}</p>}
                {['SUBMITTED', 'ASSIGNED'].includes(a.status) && (
                  <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-full border border-brand-200 px-4 py-2 text-sm font-semibold text-brand-800 hover:bg-brand-50">
                    <Upload className="h-4 w-4" /> {t('support.uploadDoc')}
                    <input type="file" className="sr-only" accept="image/*,application/pdf" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void upload({ id: a.id, file: f }); }} />
                  </label>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
