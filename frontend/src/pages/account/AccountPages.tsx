import {
  Bell,
  Download,
  KeyRound,
  ShieldCheck,
  Trash2,
  UserCog,
  UserPlus,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  useChangePinMutation,
  useDeleteAccountMutation,
  useExportDataMutation,
  useMarkNotificationsReadMutation,
  useMeQuery,
  useNotificationsQuery,
  useUpdateProfileMutation,
  useUpgradeAccountMutation,
} from '../../api/authApi';
import { errorMessage } from '../../api/baseApi';
import { useMyBlocksQuery, useUnblockMutation } from '../../api/communityApi';
import type { Lang, Me } from '../../api/types';
import { useAppDispatch } from '../../app/hooks';
import { wipeAll } from '../../app/store';
import { LanguageSwitcher } from '../../components/Layout';
import { PinField, isWeakPin, pinIsValid } from '../../components/PrivacyBox';
import { Alert, Badge, Button, ButtonLink, EmptyState, PageHeader, Spinner, TextInput, cx, formatDate } from '../../components/kit';
import { setLanguage, signedIn } from '../../features/session/sessionSlice';

/** "My space": one private place with tabs for everything linked to the account. */
/** "My space": the sidebar does the navigation; this frames each section. */
export function MySpaceLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const sections: Record<string, [string, string]> = {
    '/my/reports': [t('mySpace.reports'), t('mySpace.reportsText')],
    '/my/messages': [t('mySpace.messages'), t('mySpace.messagesText')],
    '/my/sessions': [t('mySpace.sessions'), t('mySpace.sessionsText')],
    '/my/support': [t('mySpace.support'), t('mySpace.supportText')],
    '/my/stories': [t('mySpace.stories'), t('mySpace.storiesText')],
    '/my/settings': [t('mySpace.settings'), t('mySpace.settingsText')],
  };
  const head = sections[pathname];
  return (
    <div className="container-page py-8 sm:py-10">
      {head && <PageHeader title={head[0]} subtitle={head[1]} />}
      <Outlet />
    </div>
  );
}

function ReferenceAccountSettings() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [changePin, changeState] = useChangePinMutation();
  const [upgradePin, setUpgradePin] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [upgrade, upgradeState] = useUpgradeAccountMutation();
  const [localError, setLocalError] = useState<string | null>(null);
  return (
    <>
      <section className="card">
        <h2 className="mb-2 flex items-center gap-2 text-xl"><KeyRound className="h-5 w-5" /> {t('account.referenceTitle')}</h2>
        <p className="mb-4 text-sm text-brand-700">{t('account.referenceText')}</p>
        <div className="flex items-center gap-3">
          <span className="label !mb-0">{t('account.language')}</span>
          <LanguageSwitcher />
        </div>
      </section>

      <section className="card">
        <h2 className="mb-4 text-xl">{t('account.changePin')}</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setLocalError(null);
            if (isWeakPin(newPin)) return setLocalError(t('report.pinWeak'));
            try {
              await changePin({ currentPin, newPin }).unwrap();
              setCurrentPin('');
              setNewPin('');
            } catch {
              /* shown */
            }
          }}
        >
          <div className="grid gap-x-4 sm:grid-cols-2">
            <PinField label={t('account.currentPin')} value={currentPin} onChange={setCurrentPin} />
            <PinField label={t('account.newPin')} hint={t('auth.pinHint')} value={newPin} onChange={setNewPin} />
          </div>
          {changeState.isSuccess && <Alert tone="success" className="mb-3">{t('account.pinChanged')}</Alert>}
          {(localError || changeState.error) && <Alert tone="error" className="mb-3">{localError ?? errorMessage(changeState.error)}</Alert>}
          <Button type="submit" loading={changeState.isLoading} disabled={!pinIsValid(currentPin) || !pinIsValid(newPin)}>{t('common.save')}</Button>
        </form>
      </section>

      <section className="card">
        <h2 className="mb-2 flex items-center gap-2 text-xl"><UserPlus className="h-5 w-5" /> {t('account.upgradeTitle')}</h2>
        <p className="mb-4 text-sm text-brand-700">{t('account.upgradeText')}</p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await upgrade({ pin: upgradePin, username, password }).unwrap();
              dispatch(signedIn(res));
            } catch {
              /* shown */
            }
          }}
        >
          <div className="grid gap-x-4 sm:grid-cols-2">
            <TextInput label={t('auth.username')} hint={t('auth.usernameHint')} autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} required minLength={3} maxLength={30} />
            <TextInput label={t('auth.password')} hint={t('auth.passwordHint')} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={10} />
          </div>
          <PinField label={t('account.currentPin')} value={upgradePin} onChange={setUpgradePin} />
          {upgradeState.error && <Alert tone="error" className="mb-3">{errorMessage(upgradeState.error)}</Alert>}
          <Button type="submit" variant="secondary" loading={upgradeState.isLoading} disabled={!pinIsValid(upgradePin)}>{t('account.upgrade')}</Button>
        </form>
      </section>
    </>
  );
}

function FullAccountSettings({ me }: { me: Me }) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const [update, updateState] = useUpdateProfileMutation();
  const [email, setEmail] = useState(me.email ?? '');
  const [phone, setPhone] = useState(me.phone ?? '');
  return (
    <>
      <section className="card">
        <h2 className="mb-4 flex items-center gap-2 text-xl"><UserCog className="h-5 w-5" /> {t('account.profile')}</h2>
        <div className="mb-4 flex items-center gap-3">
          <span className="label !mb-0">{t('account.language')}</span>
          <LanguageSwitcher />
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void update({ email, phone }).unwrap().then((m) => dispatch(setLanguage(m.language as Lang)));
          }}
        >
          <div className="grid gap-x-4 sm:grid-cols-2">
            <TextInput label={t('auth.emailOptional')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <TextInput label={t('auth.phoneOptional')} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          {updateState.isSuccess && <Alert tone="success" className="mb-3">✓</Alert>}
          {updateState.error && <Alert tone="error" className="mb-3">{errorMessage(updateState.error)}</Alert>}
          <Button type="submit" loading={updateState.isLoading}>{t('common.save')}</Button>
        </form>
      </section>

      <section className="card">
        <h2 className="mb-4 flex items-center gap-2 text-xl"><KeyRound className="h-5 w-5" /> {t('account.security')}</h2>
        <div className="flex flex-wrap gap-3">
          <ButtonLink to="/account/password" variant="secondary">{t('auth.changePasswordTitle')}</ButtonLink>
          {me.twoFactorEnabled ? (
            <Badge tone="green" className="!px-3 !py-2"><ShieldCheck className="h-4 w-4" /> Two-step login on</Badge>
          ) : (
            <ButtonLink to="/account/two-factor" variant="secondary">{t('auth.twoFactorTitle')}</ButtonLink>
          )}
        </div>
      </section>
    </>
  );
}

/** Settings tab of My space. */
export function AccountPage() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { data: me, isLoading } = useMeQuery();
  const [exportData, exportState] = useExportDataMutation();
  const [del, delState] = useDeleteAccountMutation();
  const { data: blocks } = useMyBlocksQuery();
  const [unblock] = useUnblockMutation();
  const [confirmPw, setConfirmPw] = useState('');

  if (isLoading || !me) return <Spinner />;
  const reference = me.kind === 'REFERENCE';

  return (
    <div className="max-w-3xl space-y-6">
      {reference ? <ReferenceAccountSettings /> : <FullAccountSettings key={me.id} me={me} />}

      {!!blocks?.length && (
        <section className="card">
          <h2 className="mb-3 text-xl">{t('account.blocks')}</h2>
          <ul className="divide-y divide-brand-100 text-sm">
            {blocks.map((b, i) => (
              <li key={b.id} className="flex items-center justify-between py-2">
                <span>Blocked person #{i + 1} · {formatDate(b.createdAt)}</span>
                <Button size="sm" variant="ghost" onClick={() => void unblock(b.id)}>{t('account.unblock')}</Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <h2 className="mb-2 flex items-center gap-2 text-xl"><Download className="h-5 w-5" /> {t('account.privacy')}</h2>
        <p className="mb-3 text-sm text-brand-700">{t('account.exportText')}</p>
        <Button
          variant="secondary"
          loading={exportState.isLoading}
          onClick={async () => {
            const data = await exportData().unwrap();
            const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
            const a = document.createElement('a');
            a.href = url;
            a.download = 'my-data.json';
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}
        >
          {t('account.export')}
        </Button>
      </section>

      <section className="card border-sos-100">
        <h2 className="mb-2 flex items-center gap-2 text-xl text-sos-700"><Trash2 className="h-5 w-5" /> {t('account.deleteTitle')}</h2>
        <p className="mb-3 text-sm text-brand-700">{t('account.deleteText')}</p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!confirm(t('account.deleteTitle') + '?')) return;
            try {
              await del({ password: confirmPw }).unwrap();
              dispatch(wipeAll());
              navigate('/', { replace: true });
            } catch {
              /* shown */
            }
          }}
        >
          {reference ? (
            <PinField label={t('account.deleteConfirmPin')} value={confirmPw} onChange={setConfirmPw} />
          ) : (
            <TextInput label={t('account.deleteConfirm')} type="password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} />
          )}
          {delState.error && <Alert tone="error" className="mb-3">{errorMessage(delState.error)}</Alert>}
          <Button type="submit" variant="danger" disabled={!confirmPw} loading={delState.isLoading}>{t('account.deleteTitle')}</Button>
        </form>
      </section>
    </div>
  );
}

export function NotificationsPage() {
  const { t } = useTranslation();
  const { data, isLoading } = useNotificationsQuery();
  const [markRead] = useMarkNotificationsReadMutation();
  useEffect(() => {
    if (data?.unread) void markRead({});
  }, [data?.unread, markRead]);
  return (
    <div className="container-page max-w-2xl py-10">
      <PageHeader title={t('nav.notifications')} />
      {isLoading ? <Spinner /> : !data?.items.length ? <EmptyState icon={<Bell />} title={t('common.empty')} /> : (
        <ul className="space-y-2">
          {data.items.map((n) => (
            <li key={n.id}>
              <Link to={n.link ?? '#'} className={cx('card flex items-start gap-3 !p-4 hover:shadow-md', !n.readAt && 'border-primary/40 bg-lavender-50/40')}>
                <Bell className={cx('mt-0.5 h-4 w-4', n.readAt ? 'text-brand-300' : 'text-accent-500')} />
                <div className="flex-1">
                  <p className="font-semibold text-brand-900">{n.title}</p>
                  {n.body && <p className="text-sm text-brand-700">{n.body}</p>}
                </div>
                <span className="text-xs text-brand-500">{formatDate(n.createdAt, true)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
