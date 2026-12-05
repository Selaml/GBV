import { CheckCircle2, HeartHandshake, PauseCircle, PlayCircle, ShieldCheck, Ticket } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { errorMessage } from '../../api/baseApi';
import {
  HELP_CATEGORIES,
  ORG_TYPES,
  useOfferHelpMutation,
  useProviderActiveMutation,
  useProviderRedeemMutation,
  useProviderViewQuery,
  type HelpCategory,
  type OfferInput,
  type OrgType,
} from '../../api/helpApi';
import { useSession } from '../../app/hooks';
import { Captcha, type CaptchaValue } from '../../components/Captcha';
import { Alert, Badge, Button, Checkbox, PageHeader, SelectInput, Spinner, TextArea, TextInput, formatDate } from '../../components/kit';

/** Public form: an organisation offers a donated service. No account needed; staff check it first. */
export function OfferHelpPage() {
  const { t } = useTranslation();
  const { token } = useSession();
  const [v, setV] = useState<OfferInput>({
    orgName: '',
    orgType: 'HOSPITAL',
    category: 'MEDICAL',
    title: '',
    description: '',
    quantity: 5,
    period: 'MONTH',
    validUntil: '',
    region: '',
    city: '',
    address: '',
    contactName: '',
    contactPhone: '',
    contactEmail: '',
    privacyAgreed: false,
    website: '',
  });
  const [captcha, setCaptcha] = useState<CaptchaValue>({});
  const [reset, setReset] = useState(0);
  const [send, { isLoading, error, isSuccess }] = useOfferHelpMutation();
  const set = (p: Partial<OfferInput>) => setV((x) => ({ ...x, ...p }));

  if (isSuccess) {
    return (
      <div className="container-page max-w-xl py-16 text-center">
        <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-border bg-muted text-foreground"><CheckCircle2 className="h-8 w-8" /></span>
        <h1 className="text-3xl">{t('offer.thanksTitle')}</h1>
        <p className="mt-3 text-brand-800">{t('offer.thanksText')}</p>
      </div>
    );
  }

  return (
    <div className="container-page max-w-3xl py-12">
      <PageHeader eyebrow={t('offer.eyebrow')} title={t('offer.title')} subtitle={t('offer.subtitle')} />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {[t('offer.step1'), t('offer.step2'), t('offer.step3')].map((s, i) => (
          <div key={i} className="flex gap-3 rounded-xl bg-lavender-50 p-4 text-sm text-brand-900">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-card font-semibold text-lavender-700">{i + 1}</span>
            {s}
          </div>
        ))}
      </div>
      <form
        className="card"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await send({
              ...v,
              description: v.description || undefined,
              validUntil: v.validUntil || undefined,
              region: v.region || undefined,
              city: v.city || undefined,
              address: v.address || undefined,
              contactEmail: v.contactEmail || undefined,
              website: v.website || undefined,
              ...(token ? {} : captcha),
            }).unwrap();
          } catch {
            setReset((n) => n + 1);
          }
        }}
      >
        <h2 className="mb-3 text-lg">{t('offer.aboutYou')}</h2>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <TextInput label={t('offer.orgName')} value={v.orgName} onChange={(e) => set({ orgName: e.target.value })} required maxLength={160} />
          <SelectInput label={t('offer.orgType')} value={v.orgType} onChange={(e) => set({ orgType: e.target.value as OrgType })} options={ORG_TYPES.map((o) => ({ value: o, label: t(`offer.orgTypes.${o}`) }))} />
        </div>

        <h2 className="mt-2 mb-3 text-lg">{t('offer.whatOffer')}</h2>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <SelectInput label={t('offer.category')} value={v.category} onChange={(e) => set({ category: e.target.value as HelpCategory })} options={HELP_CATEGORIES.map((c) => ({ value: c, label: t(`offer.categories.${c}`) }))} />
          <TextInput label={t('offer.titleField')} hint={t('offer.titleHint')} value={v.title} onChange={(e) => set({ title: e.target.value })} required maxLength={160} />
        </div>
        <TextArea label={t('offer.description')} rows={3} value={v.description} onChange={(e) => set({ description: e.target.value })} maxLength={2000} optional />
        <div className="grid gap-x-4 sm:grid-cols-3">
          <TextInput label={t('offer.quantity')} type="number" min={1} max={10000} value={v.quantity} onChange={(e) => set({ quantity: Number(e.target.value) })} required />
          <SelectInput label={t('offer.period')} value={v.period} onChange={(e) => set({ period: e.target.value as 'MONTH' | 'TOTAL' })} options={[{ value: 'MONTH', label: t('offer.perMonth') }, { value: 'TOTAL', label: t('offer.inTotal') }]} />
          <TextInput label={t('offer.validUntil')} type="date" value={v.validUntil} onChange={(e) => set({ validUntil: e.target.value })} optional />
        </div>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <TextInput label={t('common.region')} value={v.region} onChange={(e) => set({ region: e.target.value })} maxLength={80} />
          <TextInput label={t('common.city')} value={v.city} onChange={(e) => set({ city: e.target.value })} maxLength={80} />
        </div>
        <TextInput label={t('offer.address')} hint={v.category === 'SHELTER' ? t('offer.addressShelter') : t('offer.addressHint')} value={v.address} onChange={(e) => set({ address: e.target.value })} maxLength={300} optional />

        <h2 className="mt-2 mb-1 text-lg">{t('offer.contact')}</h2>
        <p className="mb-3 text-sm text-brand-700">{t('offer.contactHint')}</p>
        <div className="grid gap-x-4 sm:grid-cols-3">
          <TextInput label={t('offer.contactName')} value={v.contactName} onChange={(e) => set({ contactName: e.target.value })} required maxLength={80} />
          <TextInput label={t('common.phone')} type="tel" value={v.contactPhone} onChange={(e) => set({ contactPhone: e.target.value })} required />
          <TextInput label={t('common.email')} type="email" value={v.contactEmail} onChange={(e) => set({ contactEmail: e.target.value })} optional />
        </div>
        <input type="text" tabIndex={-1} autoComplete="off" value={v.website} onChange={(e) => set({ website: e.target.value })} className="hidden" aria-hidden name="website" />
        <div className="my-3 rounded-xl border-2 border-brand-200 p-2">
          <Checkbox checked={v.privacyAgreed} onChange={(c) => set({ privacyAgreed: c })} label={t('offer.privacy')} hint={t('offer.privacyHint')} />
        </div>
        {!token && <Captcha value={captcha} onChange={setCaptcha} resetKey={reset} />}
        {error && <Alert tone="error" className="mb-3">{errorMessage(error)}</Alert>}
        <Button type="submit" size="lg" loading={isLoading} disabled={!v.privacyAgreed} icon={<HeartHandshake className="h-5 w-5" />}>{t('offer.send')}</Button>
      </form>
    </div>
  );
}

/** The organisation's private page (from its link): confirm vouchers, see what was used, pause the offer. */
export function ProviderPage() {
  const { t } = useTranslation();
  const { token = '' } = useParams();
  const { data, isLoading, error } = useProviderViewQuery(token);
  const [code, setCode] = useState('');
  const [redeem, redeemState] = useProviderRedeemMutation();
  const [setActive, activeState] = useProviderActiveMutation();
  if (isLoading) return <Spinner />;
  if (error || !data) return <div className="container-page max-w-xl py-16"><Alert tone="warning">{errorMessage(error)}</Alert></div>;
  const paused = data.status === 'PAUSED';
  return (
    <div className="container-page max-w-3xl py-12">
      <PageHeader eyebrow={data.orgName} title={data.title} subtitle={t('provider.subtitle')} />
      <Alert className="mb-6" title={t('provider.keepSafe')}>{t('provider.keepSafeText')}</Alert>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl bg-card p-5 shadow-soft"><p className="text-2xl font-semibold">{data.remaining}</p><p className="text-sm text-brand-700">{data.period === 'MONTH' ? t('provider.leftMonth') : t('provider.leftTotal')}</p></div>
        <div className="rounded-xl bg-card p-5 shadow-soft"><p className="text-2xl font-semibold">{data.used}</p><p className="text-sm text-brand-700">{t('provider.used')}</p></div>
        <div className="rounded-xl bg-card p-5 shadow-soft">
          <Badge tone={paused ? 'gray' : data.status === 'APPROVED' ? 'green' : 'red'}>{t(`provider.status.${data.status}`)}</Badge>
          {(data.status === 'APPROVED' || paused) && (
            <Button size="sm" variant="secondary" className="mt-3" loading={activeState.isLoading} icon={paused ? <PlayCircle className="h-4 w-4" /> : <PauseCircle className="h-4 w-4" />} onClick={() => void setActive({ token, active: paused })}>
              {paused ? t('provider.resume') : t('provider.pause')}
            </Button>
          )}
        </div>
      </div>

      <form
        className="card mb-6"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await redeem({ token, code: code.trim() }).unwrap();
            setCode('');
          } catch {
            /* shown */
          }
        }}
      >
        <h2 className="mb-1 flex items-center gap-2 text-lg"><Ticket className="h-5 w-5" /> {t('provider.confirmTitle')}</h2>
        <p className="mb-4 text-sm text-brand-700">{t('provider.confirmText')}</p>
        <div className="flex flex-wrap gap-2">
          <input className="input max-w-xs font-mono text-lg tracking-widest uppercase" placeholder="VXXXX-XXXX-XXXX" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={20} autoComplete="off" aria-label={t('provider.code')} />
          <Button type="submit" loading={redeemState.isLoading} disabled={code.trim().length < 8} icon={<ShieldCheck className="h-4 w-4" />}>{t('provider.confirm')}</Button>
        </div>
        {redeemState.isSuccess && <Alert tone="success" className="mt-3">{t('provider.confirmed', { nickname: redeemState.data?.nickname })}</Alert>}
        {redeemState.error && <Alert tone="error" className="mt-3">{errorMessage(redeemState.error)}</Alert>}
      </form>

      <section className="card">
        <h2 className="mb-3 text-lg">{t('provider.vouchers')}</h2>
        {!data.vouchers.length ? <p className="text-sm text-brand-600">{t('common.empty')}</p> : (
          <ul className="divide-y divide-brand-100 text-sm">
            {data.vouchers.map((v, i) => (
              <li key={i} className="flex flex-wrap items-center gap-3 py-2">
                <span className="font-semibold">{v.nickname}</span>
                <span className="font-mono text-brand-600">…{v.codeEnd}</span>
                <span className="text-brand-600">{t('provider.given', { date: formatDate(v.issuedAt) })}</span>
                <span className="ml-auto"><Badge tone={v.status === 'USED' ? 'gray' : 'green'}>{v.status === 'USED' ? t('provider.usedOn', { date: formatDate(v.usedAt) }) : t('provider.notUsed')}</Badge></span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-brand-600">{t('provider.privacy')}</p>
      </section>
    </div>
  );
}
