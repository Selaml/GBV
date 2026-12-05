import { Check, Copy, FileUp, KeyRound, Paperclip, ShieldCheck, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { errorMessage } from '../../api/baseApi';
import { usePublicSettingsQuery, useSuggestInstitutionsQuery } from '../../api/publicApi';
import {
  useCreateAssistedReportMutation,
  useCreateReportMutation,
  useRemoveEvidenceMutation,
  useReportQuery,
  useSubmitReportMutation,
  useUpdateReportMutation,
  useUploadEvidenceMutation,
} from '../../api/reportsApi';
import { VIOLENCE_TYPES, type ReportFields, type ShareSettings, type ViolenceType } from '../../api/types';
import { useAppDispatch, useSession } from '../../app/hooks';
import { Captcha, type CaptchaValue } from '../../components/Captcha';
import { InstitutionDetailsButton } from '../../components/InstitutionProfile';
import { PinField, PrivacyBox, isWeakPin, pinIsValid } from '../../components/PrivacyBox';
import { Alert, Badge, Button, Checkbox, PageHeader, Spinner, TextArea, TextInput, cx, formatBytes } from '../../components/kit';
import { rememberReportCode, signedIn } from '../../features/session/sessionSlice';

const DEFAULT_SHARE: ShareSettings = { description: true, location: true, perpetrator: false, evidence: false, contact: false };
type Step = 'what' | 'details' | 'evidence' | 'where' | 'review';
const STEPS: Step[] = ['what', 'details', 'evidence', 'where', 'review'];

export function CodeCard({ code }: { code: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-xl border border-dashed border-border bg-muted/60 p-5">
      <p className="flex items-center gap-2 font-semibold text-brand-900">
        <KeyRound className="h-5 w-5 text-accent-600" /> {t('report.codeTitle')}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <code className="rounded-xl bg-card px-4 py-2 font-mono text-2xl font-semibold tracking-widest text-brand-900">{code}</code>
        <Button
          variant="secondary"
          size="sm"
          icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          onClick={() => {
            void navigator.clipboard?.writeText(code);
            setCopied(true);
          }}
        >
          {copied ? t('common.copied') : t('common.copy')}
        </Button>
      </div>
      <p className="mt-3 text-sm text-brand-800">{t('report.codeText')}</p>
    </div>
  );
}

export default function ReportWizard({ assisted = false }: { assisted?: boolean }) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { token, reportCodes } = useSession();
  const [params] = useSearchParams();
  const { data: settings } = usePublicSettingsQuery();

  const resumeId = params.get('draft');
  const [reportId, setReportId] = useState<string | null>(resumeId);
  const [code, setCode] = useState<string | undefined>(resumeId ? reportCodes[resumeId] : undefined);
  const [step, setStep] = useState<Step>(resumeId ? 'details' : 'what');
  const [fields, setFields] = useState<ReportFields>({ violenceType: (params.get('type') as ViolenceType) ?? null, involvesMinor: false });
  const [consentStatement, setConsentStatement] = useState('');
  const [selected, setSelected] = useState<Record<string, ShareSettings>>({});
  const [consent, setConsent] = useState(false);
  const [captcha, setCaptcha] = useState<CaptchaValue>({});
  const [captchaReset, setCaptchaReset] = useState(0);
  const [honeypot, setHoneypot] = useState('');
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  /** Not signed in and not a representative: sending creates a private account (code + PIN). */
  const anonymous = !token && !assisted;
  /** Remembered at send time: signing in afterwards must not hide the code on the success screen. */
  const [sentAnonymously, setSentAnonymously] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  const existing = useReportQuery({ id: reportId ?? '', code }, { skip: !reportId });
  const [createReport, createState] = useCreateReportMutation();
  const [createAssisted, assistedState] = useCreateAssistedReportMutation();
  const [updateReport, updateState] = useUpdateReportMutation();
  const [upload, uploadState] = useUploadEvidenceMutation();
  const [removeEvidence] = useRemoveEvidenceMutation();
  const [submit, submitState] = useSubmitReportMutation();

  // Load a resumed draft into the form once.
  useEffect(() => {
    const r = existing.data;
    if (r && resumeId && !fields.description) {
      setFields({
        violenceType: r.violenceType,
        incidentDate: r.incidentDate,
        region: r.region,
        city: r.city,
        locationDetail: r.locationDetail,
        description: r.description,
        perpetratorDetails: r.perpetratorDetails,
        contactInfo: r.contactInfo,
        involvesMinor: r.involvesMinor,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existing.data?.id]);

  const suggestions = useSuggestInstitutionsQuery(
    { violenceType: (fields.violenceType ?? 'OTHER') as ViolenceType, region: fields.region ?? undefined, city: fields.city ?? undefined },
    { skip: step !== 'where' && step !== 'review' },
  );

  const set = (patch: Partial<ReportFields>) => setFields((f) => ({ ...f, ...patch }));
  const cleanFields = useMemo(
    () =>
      Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== null && v !== '' && v !== undefined)) as ReportFields,
    [fields],
  );

  /** Creates the draft the first time, then keeps it updated. */
  async function saveDraft(): Promise<boolean> {
    setError(null);
    try {
      if (!reportId) {
        const res = assisted
          ? await createAssisted({ ...cleanFields, consentStatement }).unwrap()
          : await createReport(cleanFields).unwrap();
        setReportId(res.report.id);
        setCode(res.referenceCode);
        dispatch(rememberReportCode({ id: res.report.id, code: res.referenceCode }));
      } else {
        await updateReport({ id: reportId, code, fields: cleanFields }).unwrap();
      }
      return true;
    } catch (e) {
      setError(errorMessage(e));
      return false;
    }
  }

  async function goNext() {
    const i = STEPS.indexOf(step);
    if (step === 'what' && !fields.violenceType) return setError(t('report.whatQuestion'));
    if (step === 'details') {
      if ((fields.description ?? '').trim().length < 20) return setError(t('report.descriptionHint'));
      if (assisted && consentStatement.trim().length < 10) return setError('Write what the survivor agreed to.');
      if (!(await saveDraft())) return;
    }
    setError(null);
    setStep(STEPS[i + 1]);
  }

  function toggleInstitution(id: string) {
    setSelected((s) => {
      const copy = { ...s };
      if (copy[id]) delete copy[id];
      else copy[id] = { ...DEFAULT_SHARE, evidence: (existing.data?.evidence.length ?? 0) > 0 };
      return copy;
    });
  }

  async function send() {
    if (!reportId) return;
    setError(null);
    if (anonymous) {
      if (!pinIsValid(pin)) return setError(t('auth.pinHint'));
      if (pin !== pin2) return setError(t('report.pinMismatch'));
      if (isWeakPin(pin)) return setError(t('report.pinWeak'));
    }
    try {
      const res = await submit({
        id: reportId,
        code,
        recipients: Object.entries(selected).map(([institutionId, share]) => ({ institutionId, share })),
        consent,
        website: honeypot || undefined,
        ...(anonymous ? { pin } : {}),
        ...(token ? {} : captcha),
      }).unwrap();
      // The anonymous report now has its own private account: sign in to it.
      setSentAnonymously(anonymous);
      if (res.session) dispatch(signedIn(res.session));
      setSent(true);
    } catch (e) {
      setError(errorMessage(e));
      setCaptchaReset((n) => n + 1);
    }
  }

  if (resumeId && existing.isLoading) return <Spinner />;
  if (resumeId && existing.isError)
    return (
      <div className="container-page py-12">
        <Alert tone="warning">{t('track.subtitle')}</Alert>
      </div>
    );

  if (sent && reportId) {
    return (
      <div className="container-page max-w-2xl py-12">
        <div className="card text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="text-3xl">{t('report.sentTitle')}</h1>
          {!assisted && <p className="mt-2 text-brand-700">{t('report.sentText')}</p>}
        </div>
        {code && (sentAnonymously || assisted) && (
          <div className="mt-6">
            <CodeCard code={code} />
          </div>
        )}
        {!assisted && <PrivacyBox className="mt-6" />}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button onClick={() => navigate(assisted ? `/staff/assisted/${reportId}` : `/my/reports/${reportId}`)}>
            {assisted ? t('report.viewReport') : t('report.goToMySpace')}
          </Button>
          <Button variant="secondary" onClick={() => window.location.reload()}>
            {t('report.startOver')}
          </Button>
        </div>
      </div>
    );
  }

  const busy = createState.isLoading || assistedState.isLoading || updateState.isLoading;
  const evidence = existing.data?.evidence ?? [];

  return (
    <div className={cx('py-10', assisted ? '' : 'container-page max-w-3xl')}>
      <PageHeader
        title={assisted ? 'New assisted report' : t('report.title')}
        subtitle={assisted ? 'Register a report in person, on behalf of a survivor, with her consent.' : t('report.subtitle')}
      />
      {!assisted && (
        <Alert tone="warning" className="mb-6" title={t('report.dangerBanner')}>
          <div className="mt-1 flex flex-wrap gap-3">
            {settings?.emergencyContacts.map((c) => (
              <a key={c.number} href={`tel:${c.number}`} className="font-semibold underline">
                {c.label} {c.number}
              </a>
            ))}
          </div>
        </Alert>
      )}

      <ol className="mb-8 flex gap-2" aria-label="Steps">
        {STEPS.map((s, i) => {
          const idx = STEPS.indexOf(step);
          return (
            <li key={s} className="flex-1">
              <div className={cx('h-1 rounded-full', i <= idx ? 'bg-primary' : 'bg-muted')} />
              <p className={cx('mt-1.5 hidden text-xs font-semibold sm:block', i === idx ? 'text-brand-900' : 'text-brand-400')}>
                {t(`report.steps.${s}`)}
              </p>
            </li>
          );
        })}
      </ol>

      {step === 'what' && !assisted && <PrivacyBox className="mb-6" />}

      {code && step !== 'what' && (anonymous || assisted) && (
        <div className="mb-6">
          <CodeCard code={code} />
        </div>
      )}

      <div className="card">
        {step === 'what' && (
          <>
            <h2 className="mb-4 text-xl">{t('report.whatQuestion')}</h2>
            <div className="mb-6 grid gap-2 sm:grid-cols-2">
              {VIOLENCE_TYPES.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => set({ violenceType: v })}
                  className={cx(
                    'rounded-lg border px-3.5 py-2.5 text-left text-sm font-medium transition',
                    fields.violenceType === v ? 'border-primary bg-lavender-50 text-foreground ring-1 ring-primary' : 'border-brand-100 text-brand-800 hover:border-brand-300',
                  )}
                  aria-pressed={fields.violenceType === v}
                >
                  {t(`violence.${v}`)}
                </button>
              ))}
            </div>
            <div className="grid gap-x-4 sm:grid-cols-3">
              <TextInput label={t('report.whenQuestion')} hint={t('report.whenHint')} type="date" max={new Date().toISOString().slice(0, 10)} value={fields.incidentDate ?? ''} onChange={(e) => set({ incidentDate: e.target.value })} optional />
              <TextInput label={t('common.region')} value={fields.region ?? ''} onChange={(e) => set({ region: e.target.value })} maxLength={80} optional />
              <TextInput label={t('common.city')} value={fields.city ?? ''} onChange={(e) => set({ city: e.target.value })} maxLength={80} optional />
            </div>
            <Checkbox checked={!!fields.involvesMinor} onChange={(v) => set({ involvesMinor: v })} label={t('report.minor')} hint={t('report.minorHint')} />
          </>
        )}

        {step === 'details' && (
          <>
            <TextArea label={t('report.description')} hint={t('report.descriptionHint')} rows={7} maxLength={10000} value={fields.description ?? ''} onChange={(e) => set({ description: e.target.value })} />
            <TextArea label={t('report.locationDetail')} hint={t('report.locationHint')} rows={2} maxLength={1000} value={fields.locationDetail ?? ''} onChange={(e) => set({ locationDetail: e.target.value })} optional />
            <TextArea label={t('report.perpetrator')} hint={t('report.perpetratorHint')} rows={3} maxLength={3000} value={fields.perpetratorDetails ?? ''} onChange={(e) => set({ perpetratorDetails: e.target.value })} optional />
            <TextInput label={t('report.contact')} hint={t('report.contactHint')} maxLength={300} value={fields.contactInfo ?? ''} onChange={(e) => set({ contactInfo: e.target.value })} optional />
            {assisted && (
              <TextArea
                label="What did the survivor agree to?"
                hint="In a sentence or two: which institutions, and what she agreed to share. This is stored with the report."
                rows={3}
                value={consentStatement}
                onChange={(e) => setConsentStatement(e.target.value)}
              />
            )}
          </>
        )}

        {step === 'evidence' && (
          <>
            <h2 className="mb-1 text-xl">{t('report.evidenceTitle')}</h2>
            <p className="mb-4 text-sm text-brand-700">{t('report.evidenceHint')}</p>
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-brand-200 p-8 text-center hover:border-primary hover:bg-lavender-50">
              <FileUp className="h-8 w-8 text-brand-500" />
              <span className="font-semibold text-brand-800">{uploadState.isLoading ? t('common.loading') : t('report.addFile')}</span>
              <span className="text-xs text-brand-500">JPG, PNG, PDF, MP3, MP4… max 15 MB</span>
              <input
                type="file"
                className="sr-only"
                accept="image/*,application/pdf,audio/*,video/*,text/plain"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file || !reportId) return;
                  setError(null);
                  try {
                    await upload({ id: reportId, code, file }).unwrap();
                  } catch (err) {
                    setError(errorMessage(err));
                  }
                }}
              />
            </label>
            {!!evidence.length && (
              <ul className="mt-4 divide-y divide-brand-100 rounded-xl border border-brand-100">
                {evidence.map((f) => (
                  <li key={f.id} className="flex items-center gap-3 p-3 text-sm">
                    <Paperclip className="h-4 w-4 text-brand-500" />
                    <span className="min-w-0 flex-1 truncate">{f.originalName}</span>
                    <span className="text-brand-500">{formatBytes(f.size)}</span>
                    <button
                      onClick={() => reportId && void removeEvidence({ id: reportId, code, evidenceId: f.id })}
                      className="rounded-lg p-1.5 text-sos-600 hover:bg-sos-50"
                      aria-label={t('common.delete')}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {step === 'where' && (
          <>
            <h2 className="mb-1 text-xl">{t('report.chooseInstitutions')}</h2>
            <p className="mb-4 text-sm text-brand-700">{t('report.chooseHint')}</p>
            {suggestions.isLoading ? (
              <Spinner />
            ) : (
              <ul className="space-y-3">
                {suggestions.data?.map((i) => {
                  const share = selected[i.id];
                  return (
                    <li key={i.id} className={cx('rounded-lg border p-4 transition', share ? 'border-primary bg-lavender-50/60 ring-1 ring-primary' : 'border-brand-100')}>
                      <label className={cx('flex items-start gap-3', i.acceptsReports ? 'cursor-pointer' : 'opacity-70')}>
                        <input type="checkbox" className="mt-1 h-5 w-5 accent-brand-700" disabled={!i.acceptsReports} checked={!!share} onChange={() => toggleInstitution(i.id)} />
                        <span className="flex-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-brand-900">{i.name}</span>
                            <Badge tone="brand">{t(`institutionType.${i.type}`)}</Badge>
                          </span>
                          <span className="block text-sm text-brand-600">{i.city}, {i.region} {i.phone && `· ${i.phone}`}</span>
                          {!!i.services.length && (
                            <span className="mt-1 block text-sm text-brand-800">{i.services.slice(0, 3).join(' · ')}{i.services.length > 3 ? ' …' : ''}</span>
                          )}
                          <InstitutionDetailsButton
                            id={i.id}
                            name={i.name}
                            chosen={!!share}
                            onChoose={i.acceptsReports && !share ? () => toggleInstitution(i.id) : undefined}
                            className="mt-1 text-sm font-semibold text-brand-600 underline hover:text-brand-800"
                          />
                          {!i.acceptsReports && <span className="mt-1 block text-sm text-accent-700">{t('report.notOnline')}</span>}
                        </span>
                      </label>
                      {share && (
                        <div className="mt-3 border-t border-lavender-200 pt-3">
                          <p className="mb-1 text-sm font-semibold text-brand-800">{t('report.whatToShare', { name: i.name })}</p>
                          <div className="grid sm:grid-cols-2">
                            {(Object.keys(DEFAULT_SHARE) as (keyof ShareSettings)[]).map((k) => (
                              <Checkbox key={k} checked={share[k]} onChange={(v) => setSelected((s) => ({ ...s, [i.id]: { ...s[i.id], [k]: v } }))} label={t(`report.share.${k}`)} />
                            ))}
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}

        {step === 'review' && (
          <>
            <h2 className="mb-4 text-xl">{t('report.steps.review')}</h2>
            <dl className="mb-6 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="font-semibold text-brand-600">{t('report.whatQuestion')}</dt><dd>{fields.violenceType && t(`violence.${fields.violenceType}`)}</dd></div>
              <div><dt className="font-semibold text-brand-600">{t('report.whenQuestion')}</dt><dd>{fields.incidentDate || '—'}</dd></div>
              <div className="sm:col-span-2"><dt className="font-semibold text-brand-600">{t('report.description')}</dt><dd className="line-clamp-4 whitespace-pre-wrap">{fields.description}</dd></div>
              <div className="sm:col-span-2">
                <dt className="font-semibold text-brand-600">{t('report.chooseInstitutions')}</dt>
                <dd>
                  <ul className="mt-1 space-y-1">
                    {Object.entries(selected).map(([id, s]) => (
                      <li key={id}>
                        <strong>{suggestions.data?.find((x) => x.id === id)?.name}</strong>:{' '}
                        {(Object.keys(s) as (keyof ShareSettings)[]).filter((k) => s[k]).map((k) => t(`report.share.${k}`)).join(', ')}
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            </dl>
            {/* Honeypot: hidden from people, bots fill it in. */}
            <input type="text" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} className="hidden" aria-hidden name="website" />
            {anonymous && (
              <div className="mb-5 rounded-xl border border-brand-200 bg-brand-50/60 p-4">
                <h3 className="mb-1 text-base font-semibold">{t('report.pinTitle')}</h3>
                <p className="mb-4 text-sm text-brand-700">{t('report.pinText')}</p>
                <div className="grid gap-x-4 sm:grid-cols-2">
                  <PinField label={t('auth.pin')} hint={t('auth.pinHint')} value={pin} onChange={setPin} />
                  <PinField label={t('auth.confirmPin')} value={pin2} onChange={setPin2} />
                </div>
              </div>
            )}
            {!token && <Captcha value={captcha} onChange={setCaptcha} resetKey={captchaReset} />}
            <div className="rounded-xl border-2 border-brand-200 p-3">
              <Checkbox checked={consent} onChange={setConsent} label={t('report.consent')} />
            </div>
          </>
        )}

        {error && <Alert tone="error" className="mt-4">{error}</Alert>}
        {savedMsg && <Alert tone="success" className="mt-4">{t('report.draftSaved')}</Alert>}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-brand-100 pt-5">
          <div className="flex gap-2">
            {step !== 'what' && (
              <Button variant="ghost" onClick={() => setStep(STEPS[STEPS.indexOf(step) - 1])}>
                {t('common.back')}
              </Button>
            )}
            {reportId && step !== 'review' && (
              <Button
                variant="secondary"
                loading={updateState.isLoading}
                onClick={async () => {
                  if (await saveDraft()) {
                    setSavedMsg(true);
                    setTimeout(() => setSavedMsg(false), 2500);
                  }
                }}
              >
                {t('report.saveDraft')}
              </Button>
            )}
          </div>
          {step === 'review' ? (
            <Button
              variant="accent"
              size="lg"
              loading={submitState.isLoading}
              disabled={!consent || !Object.keys(selected).length || (anonymous && (!pinIsValid(pin) || !pinIsValid(pin2)))}
              onClick={() => void send()}
            >
              {t('report.send')}
            </Button>
          ) : step === 'where' ? (
            <Button disabled={!Object.keys(selected).length} onClick={() => setStep('review')}>
              {t('common.next')}
            </Button>
          ) : (
            <Button loading={busy} onClick={() => void goNext()}>
              {t('common.next')}
            </Button>
          )}
        </div>
      </div>
      {anonymous && (
        <p className="mt-6 text-center text-sm text-brand-600">
          <Link to="/login?with=code" className="underline">{t('report.alreadyReported')}</Link>
        </p>
      )}
    </div>
  );
}
