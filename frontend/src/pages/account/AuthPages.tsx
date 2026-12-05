import QRCode from 'qrcode';
import { KeyRound, ShieldCheck, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  useChangePasswordMutation,
  useClaimReferenceMutation,
  useEnableTwoFactorMutation,
  useLoginMutation,
  useLoginReferenceMutation,
  useLoginTwoFactorMutation,
  useRegisterMutation,
  useSetupTwoFactorMutation,
} from '../../api/authApi';
import { errorMessage } from '../../api/baseApi';
import { STAFF_ROLES, type SessionResponse } from '../../api/types';
import { useAppDispatch, useSession } from '../../app/hooks';
import { Captcha, type CaptchaValue } from '../../components/Captcha';
import { STAFF_NAV } from '../../components/StaffLayout';
import { PinField, isWeakPin, pinIsValid } from '../../components/PrivacyBox';
import { Alert, Button, TextInput, cx } from '../../components/kit';
import { passwordChanged, signedIn } from '../../features/session/sessionSlice';

/** A staff page is only a valid return path if this user's roles may open it. */
function allowedFor(from: string, res: SessionResponse) {
  if (!from.startsWith('/staff/')) return !from.startsWith('/therapist') || res.user.roles.includes('THERAPIST');
  const item = STAFF_NAV.filter((i) => i.to !== '/staff' && from.startsWith(i.to)).sort((a, b) => b.to.length - a.to.length)[0];
  return !!item && item.roles.some((r) => res.user.roles.includes(r));
}

function afterSignIn(res: SessionResponse, from: string | undefined) {
  if (res.mustChangePassword) return '/account/password';
  if (res.mustSetupTwoFactor) return '/account/two-factor';
  if (from && allowedFor(from, res)) return from;
  if (res.user.roles.some((r) => STAFF_ROLES.includes(r))) return '/staff';
  if (res.user.roles.includes('THERAPIST')) return '/therapist';
  return '/my';
}

function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="container-page flex justify-center py-16">
      <div className="w-full max-w-md">
        <h1 className="text-center text-3xl">{title}</h1>
        {subtitle && <p className="mt-2 text-center text-brand-700">{subtitle}</p>}
        <div className="card mt-8">{children}</div>
      </div>
    </div>
  );
}

type LoginMode = 'password' | 'code' | 'claim';

export function LoginPage() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  const [params] = useSearchParams();
  const [mode, setMode] = useState<LoginMode>(params.get('with') === 'code' ? 'code' : 'password');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [refCode, setRefCode] = useState('');
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [login, loginState] = useLoginMutation();
  const [login2fa, twoFaState] = useLoginTwoFactorMutation();
  const [loginRef, refState] = useLoginReferenceMutation();
  const [claim, claimState] = useClaimReferenceMutation();

  function done(res: SessionResponse) {
    dispatch(signedIn(res));
    navigate(afterSignIn(res, from), { replace: true });
  }

  function switchTo(m: LoginMode) {
    setMode(m);
    setLocalError(null);
    setPin('');
    setPin2('');
  }

  if (challenge) {
    return (
      <AuthCard title={t('auth.signInTitle')}>
        <form onSubmit={async (e) => { e.preventDefault(); try { done(await login2fa({ challengeToken: challenge, code }).unwrap()); } catch { /* shown */ } }}>
          <TextInput label={t('auth.code')} hint={t('auth.codeHint')} inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} autoFocus />
          {twoFaState.error && <Alert tone="error" className="mb-3">{errorMessage(twoFaState.error)}</Alert>}
          <Button type="submit" className="w-full" loading={twoFaState.isLoading} disabled={code.length !== 6}>{t('auth.verify')}</Button>
        </form>
      </AuthCard>
    );
  }

  const codeInput = (
    <div className="mb-4">
      <label className="label" htmlFor="ref-code">{t('auth.codeLabel')}</label>
      <input
        id="ref-code"
        className="input font-mono text-lg tracking-widest uppercase"
        placeholder="XXXX-XXXX-XXXX"
        autoComplete="off"
        value={refCode}
        onChange={(e) => setRefCode(e.target.value.toUpperCase())}
        maxLength={20}
      />
    </div>
  );

  if (mode === 'claim') {
    return (
      <AuthCard title={t('auth.setPinTitle')} subtitle={t('auth.setPinText')}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setLocalError(null);
            if (pin !== pin2) return setLocalError(t('report.pinMismatch'));
            if (isWeakPin(pin)) return setLocalError(t('report.pinWeak'));
            try {
              done(await claim({ referenceCode: refCode.trim(), pin }).unwrap());
            } catch {
              /* shown */
            }
          }}
        >
          {codeInput}
          <PinField label={t('auth.pin')} hint={t('auth.pinHint')} value={pin} onChange={setPin} />
          <PinField label={t('auth.confirmPin')} value={pin2} onChange={setPin2} />
          {(localError || claimState.error) && <Alert tone="error" className="mb-3">{localError ?? errorMessage(claimState.error)}</Alert>}
          <Button type="submit" className="w-full" loading={claimState.isLoading} disabled={refCode.trim().length < 8 || !pinIsValid(pin)}>
            {t('auth.setPinAndSignIn')}
          </Button>
        </form>
        <button className="mt-4 w-full text-center text-sm font-semibold text-brand-700 underline" onClick={() => switchTo('code')}>
          {t('auth.backToSignIn')}
        </button>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t('auth.signInTitle')}>
      <div role="tablist" className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-brand-50 p-1">
        {(['password', 'code'] as const).map((m) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            onClick={() => switchTo(m)}
            className={cx(
              'flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition',
              mode === m ? 'bg-card text-brand-900 shadow-sm' : 'text-brand-700 hover:bg-card/60',
            )}
          >
            {m === 'password' ? <User className="h-4 w-4" aria-hidden /> : <KeyRound className="h-4 w-4" aria-hidden />}
            {m === 'password' ? t('auth.tabPassword') : t('auth.tabCode')}
          </button>
        ))}
      </div>

      {mode === 'password' ? (
        <>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const res = await login({ username, password }).unwrap();
                if ('twoFactorRequired' in res) setChallenge(res.challengeToken);
                else done(res);
              } catch {
                /* shown */
              }
            }}
          >
            <TextInput label={t('auth.username')} autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
            <TextInput label={t('auth.password')} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            {loginState.error && <Alert tone="error" className="mb-3">{errorMessage(loginState.error)}</Alert>}
            <Button type="submit" className="w-full" loading={loginState.isLoading}>{t('nav.signIn')}</Button>
          </form>
          <p className="mt-4 text-center text-sm text-brand-700">
            {t('auth.noAccount')} <Link to="/register" state={{ from }} className="font-semibold underline">{t('nav.signUp')}</Link>
          </p>
        </>
      ) : (
        <>
          <p className="mb-4 text-sm text-brand-700">{t('auth.codeSignInText')}</p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                done(await loginRef({ referenceCode: refCode.trim(), pin }).unwrap());
              } catch {
                /* shown */
              }
            }}
          >
            {codeInput}
            <PinField label={t('auth.pin')} value={pin} onChange={setPin} />
            {refState.error && <Alert tone="error" className="mb-3">{errorMessage(refState.error)}</Alert>}
            <Button type="submit" className="w-full" loading={refState.isLoading} disabled={refCode.trim().length < 8 || !pinIsValid(pin)}>
              {t('nav.signIn')}
            </Button>
          </form>
          <p className="mt-4 text-center text-sm text-brand-700">
            {t('auth.firstTime')}{' '}
            <button className="font-semibold underline" onClick={() => switchTo('claim')}>{t('auth.setPin')}</button>
          </p>
        </>
      )}
    </AuthCard>
  );
}

export function RegisterPage() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { language } = useSession();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [captcha, setCaptcha] = useState<CaptchaValue>({});
  const [reset, setReset] = useState(0);
  const [register, { isLoading, error }] = useRegisterMutation();
  return (
    <AuthCard title={t('auth.signUpTitle')} subtitle={t('auth.signUpSubtitle')}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            const res = await register({ username, password, email: email || undefined, phone: phone || undefined, language, ...captcha }).unwrap();
            dispatch(signedIn(res));
            navigate(from ?? '/my', { replace: true });
          } catch {
            setReset((n) => n + 1);
          }
        }}
      >
        <TextInput label={t('auth.username')} hint={t('auth.usernameHint')} autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} required minLength={3} maxLength={30} />
        <TextInput label={t('auth.password')} hint={t('auth.passwordHint')} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={10} />
        <TextInput label={t('auth.emailOptional')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <TextInput label={t('auth.phoneOptional')} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <Captcha value={captcha} onChange={setCaptcha} resetKey={reset} />
        {error && <Alert tone="error" className="mb-3">{errorMessage(error)}</Alert>}
        <Button type="submit" className="w-full" loading={isLoading}>{t('nav.signUp')}</Button>
      </form>
      <p className="mt-4 text-center text-sm text-brand-700">
        {t('auth.haveAccount')} <Link to="/login" state={{ from }} className="font-semibold underline">{t('nav.signIn')}</Link>
      </p>
    </AuthCard>
  );
}

export function TwoFactorSetupPage() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { mustChangePassword } = useSession();
  const [setup, setupState] = useSetupTwoFactorMutation();
  const [enable, enableState] = useEnableTwoFactorMutation();
  const [qr, setQr] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [code, setCode] = useState('');

  useEffect(() => {
    setup()
      .unwrap()
      .then(async (r) => {
        setSecret(r.secret);
        setQr(await QRCode.toDataURL(r.otpauthUrl, { margin: 1, width: 220 }));
      })
      .catch(() => undefined);
  }, [setup]);

  return (
    <AuthCard title={t('auth.twoFactorTitle')} subtitle={t('auth.twoFactorText')}>
      {mustChangePassword && <Alert tone="warning" className="mb-4">Change your temporary password first. <Link to="/account/password" className="underline">Change it now</Link></Alert>}
      {setupState.error && <Alert tone="error" className="mb-3">{errorMessage(setupState.error)}</Alert>}
      <p className="mb-4 text-sm text-brand-700">{t('auth.twoFactorScan')}</p>
      {qr && <img src={qr} alt="Two-step login QR code" className="mx-auto mb-3 rounded-xl border border-brand-100" width={220} height={220} />}
      {secret && <p className="mb-4 text-center font-mono text-xs break-all text-brand-600">{secret}</p>}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            const res = await enable({ code }).unwrap();
            dispatch(signedIn(res));
            navigate(afterSignIn(res, undefined), { replace: true });
          } catch {
            /* shown */
          }
        }}
      >
        <TextInput label={t('auth.code')} inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
        {enableState.error && <Alert tone="error" className="mb-3">{errorMessage(enableState.error)}</Alert>}
        <Button type="submit" className="w-full" icon={<ShieldCheck className="h-4 w-4" />} loading={enableState.isLoading} disabled={code.length !== 6}>{t('auth.verify')}</Button>
      </form>
    </AuthCard>
  );
}

export function ChangePasswordPage() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { mustSetupTwoFactor, user } = useSession();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [change, { isLoading, error }] = useChangePasswordMutation();
  return (
    <AuthCard title={t('auth.changePasswordTitle')}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await change({ currentPassword: current, newPassword: next }).unwrap();
            dispatch(passwordChanged());
            if (mustSetupTwoFactor) navigate('/account/two-factor', { replace: true });
            else navigate(user?.roles.some((r) => STAFF_ROLES.includes(r)) ? '/staff' : '/my/settings', { replace: true });
          } catch {
            /* shown */
          }
        }}
      >
        <TextInput label={t('auth.currentPassword')} type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
        <TextInput label={t('auth.newPassword')} hint={t('auth.passwordHint')} type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={10} />
        {error && <Alert tone="error" className="mb-3">{errorMessage(error)}</Alert>}
        <Button type="submit" className="w-full" loading={isLoading}>{t('common.save')}</Button>
      </form>
    </AuthCard>
  );
}
