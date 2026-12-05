import { KeyRound, Plus, ShieldOff, ShieldPlus, UserCog } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  useAdminInstitutionsQuery,
  useAllSettingsQuery,
  useAuditQuery,
  useCreateStaffMutation,
  useResetUserPasswordMutation,
  useResetUserTwoFactorMutation,
  useSetSettingMutation,
  useSetUserActiveMutation,
  useUpdateRolesMutation,
  useUsersQuery,
} from '../../api/adminApi';
import { errorMessage } from '../../api/baseApi';
import { STAFF_ROLES, type EmergencyContact, type PublicUser, type Role } from '../../api/types';
import { Alert, Badge, Button, Checkbox, EmptyState, Modal, PageHeader, SelectInput, Spinner, TextInput, formatDate } from '../../components/kit';

const ROLE_HELP: Record<string, string> = {
  FOCAL_PERSON: 'Institution inbox (own institution only)',
  ADMIN_REPRESENTATIVE: 'Registers assisted reports',
  INSTITUTION_MANAGER: 'Institutions, focal persons, late-response alerts',
  DIRECTORY_MANAGER: 'Institutions, hospitals, shelters, legal aid',
  CONTENT_EDITOR: 'Writes guidance',
  CONTENT_REVIEWER: 'Approves guidance (doctor / lawyer)',
  THERAPIST_MANAGER: 'Verifies therapists',
  SOCIAL_WORKER: 'Checks support applications assigned to them',
  DONATION_OFFICER: 'Decides and pays support applications',
  MODERATOR: 'Stories, comments, reports',
  EVENT_MANAGER: 'Events',
  ANALYST: 'Anonymous statistics only',
  SUPER_ADMIN: 'Staff accounts, roles, settings, activity log',
};

function RolePicker({ roles, setRoles }: { roles: Role[]; setRoles: (r: Role[]) => void }) {
  return (
    <div className="mb-4 grid sm:grid-cols-2">
      {STAFF_ROLES.map((r) => (
        <Checkbox key={r} checked={roles.includes(r)} onChange={(c) => setRoles(c ? [...roles, r] : roles.filter((x) => x !== r))} label={r.replace(/_/g, ' ').toLowerCase()} hint={ROLE_HELP[r]} />
      ))}
    </div>
  );
}

function InstitutionSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { data } = useAdminInstitutionsQuery({});
  return <SelectInput label="Institution (for focal persons)" value={value} onChange={(e) => onChange(e.target.value)} options={[{ value: '', label: '—' }, ...(data?.items ?? []).map((i) => ({ value: i.id, label: i.name }))]} />;
}

function EditUser({ user, onDone }: { user: PublicUser; onDone: () => void }) {
  const [roles, setRoles] = useState<Role[]>(user.roles.filter((r) => STAFF_ROLES.includes(r)));
  const [institutionId, setInstitutionId] = useState(user.institutionId ?? '');
  const [pw, setPw] = useState('');
  const [update, uState] = useUpdateRolesMutation();
  const [resetPw, pwState] = useResetUserPasswordMutation();
  const [reset2fa, tfaState] = useResetUserTwoFactorMutation();
  const keep = user.roles.filter((r) => !STAFF_ROLES.includes(r));
  return (
    <div className="space-y-6">
      <div>
        <RolePicker roles={roles} setRoles={setRoles} />
        {roles.includes('FOCAL_PERSON') && <InstitutionSelect value={institutionId} onChange={setInstitutionId} />}
        {uState.error && <Alert tone="error" className="mb-3">{errorMessage(uState.error)}</Alert>}
        <Button loading={uState.isLoading} disabled={!roles.length && !keep.length} onClick={async () => { try { await update({ id: user.id, roles: [...keep, ...roles], institutionId: institutionId || null }).unwrap(); onDone(); } catch { /* shown */ } }}>Save roles</Button>
      </div>
      <div className="border-t border-brand-100 pt-4">
        <TextInput label="New temporary password" value={pw} onChange={(e) => setPw(e.target.value)} />
        {pwState.isSuccess && <Alert tone="success" className="mb-2">Password reset. They must change it at next sign-in.</Alert>}
        {pwState.error && <Alert tone="error" className="mb-2">{errorMessage(pwState.error)}</Alert>}
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={<KeyRound className="h-4 w-4" />} disabled={pw.length < 10} onClick={() => void resetPw({ id: user.id, temporaryPassword: pw })}>Reset password</Button>
          <Button variant="secondary" loading={tfaState.isLoading} onClick={() => void reset2fa(user.id)}>Reset two-step login</Button>
        </div>
      </div>
    </div>
  );
}

export function UsersPage() {
  const [search, setSearch] = useState('');
  const [staffOnly, setStaffOnly] = useState(true);
  const [page, setPage] = useState(1);
  const { data, isLoading } = useUsersQuery({ search, staffOnly, page });
  const [setActive] = useSetUserActiveMutation();
  const [create, cState] = useCreateStaffMutation();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<PublicUser | null>(null);
  const [nu, setNu] = useState({ username: '', temporaryPassword: '', roles: [] as Role[], institutionId: '' });
  return (
    <>
      <PageHeader title="Staff & users" subtitle="Staff accounts are created here only. Each person gets the least access their job needs. Deactivate accounts immediately when someone leaves." actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>New staff account</Button>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input className="input max-w-xs" placeholder="Search username" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        <Checkbox checked={staffOnly} onChange={(c) => { setStaffOnly(c); setPage(1); }} label="Staff only" />
      </div>
      {isLoading ? <Spinner /> : !data?.items.length ? <EmptyState title="No accounts." /> : (
        <>
          <div className="overflow-x-auto rounded-xl border border-brand-100 bg-card">
            <table className="w-full text-sm">
              <thead className="bg-brand-50 text-left text-brand-700"><tr><th className="px-4 py-3">Username</th><th className="px-4 py-3">Roles</th><th className="px-4 py-3">2FA</th><th className="px-4 py-3">Last sign-in</th><th className="px-4 py-3" /></tr></thead>
              <tbody className="divide-y divide-brand-100">
                {data.items.map((u) => (
                  <tr key={u.id} className={u.isActive ? '' : 'opacity-50'}>
                    <td className="px-4 py-3 font-semibold">{u.username}</td>
                    <td className="px-4 py-3"><span className="flex flex-wrap gap-1">{u.roles.map((r) => <Badge key={r} tone={r === 'SUPER_ADMIN' ? 'red' : r === 'USER' ? 'gray' : 'brand'}>{r.replace(/_/g, ' ').toLowerCase()}</Badge>)}</span></td>
                    <td className="px-4 py-3">{u.twoFactorEnabled ? <Badge tone="green">On</Badge> : <Badge tone="gray">Off</Badge>}</td>
                    <td className="px-4 py-3">{formatDate(u.lastLoginAt, true)}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="ghost" icon={<UserCog className="h-4 w-4" />} onClick={() => setEditing(u)}>Edit</Button>
                        <Button size="sm" variant="ghost" icon={u.isActive ? <ShieldOff className="h-4 w-4" /> : <ShieldPlus className="h-4 w-4" />} onClick={() => void setActive({ id: u.id, isActive: !u.isActive })}>{u.isActive ? 'Deactivate' : 'Reactivate'}</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <Button size="sm" variant="secondary" disabled={page * data.limit >= data.total} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </>
      )}
      <Modal open={creating} onClose={() => setCreating(false)} title="New staff account" wide>
        <form onSubmit={async (e) => { e.preventDefault(); try { await create({ ...nu, institutionId: nu.institutionId || undefined }).unwrap(); setCreating(false); setNu({ username: '', temporaryPassword: '', roles: [], institutionId: '' }); } catch { /* shown */ } }}>
          <div className="grid gap-x-4 sm:grid-cols-2">
            <TextInput label="Username" value={nu.username} onChange={(e) => setNu({ ...nu, username: e.target.value.toLowerCase() })} required />
            <TextInput label="Temporary password" hint="They must change it, then set up two-step login." value={nu.temporaryPassword} onChange={(e) => setNu({ ...nu, temporaryPassword: e.target.value })} required />
          </div>
          <RolePicker roles={nu.roles} setRoles={(roles) => setNu({ ...nu, roles })} />
          {nu.roles.includes('FOCAL_PERSON') && <InstitutionSelect value={nu.institutionId} onChange={(v) => setNu({ ...nu, institutionId: v })} />}
          {cState.error && <Alert tone="error" className="mb-3">{errorMessage(cState.error)}</Alert>}
          <Button type="submit" disabled={!nu.roles.length} loading={cState.isLoading}>Create</Button>
        </form>
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={`Edit ${editing?.username ?? ''}`} wide>
        {editing && <EditUser user={editing} onDone={() => setEditing(null)} />}
      </Modal>
    </>
  );
}

export function AuditPage() {
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const { data, isLoading } = useAuditQuery({ page, action });
  return (
    <>
      <PageHeader title="Activity log" subtitle="Every staff action and every opening of a report. Entries cannot be edited or deleted here." />
      <input className="input mb-4 max-w-sm" placeholder="Filter by action, e.g. report.view" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} />
      {isLoading ? <Spinner /> : !data?.items.length ? <EmptyState title="No entries." /> : (
        <>
          <div className="overflow-x-auto rounded-xl border border-brand-100 bg-card">
            <table className="w-full text-sm">
              <thead className="bg-brand-50 text-left text-brand-700"><tr><th className="px-4 py-3">When</th><th className="px-4 py-3">Who</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Item</th></tr></thead>
              <tbody className="divide-y divide-brand-100">
                {data.items.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-2.5 whitespace-nowrap">{formatDate(a.createdAt, true)}</td>
                    <td className="px-4 py-2.5">{a.actorUsername ?? 'system'}</td>
                    <td className="px-4 py-2.5"><code className="rounded bg-brand-50 px-1.5 py-0.5 text-xs">{a.action}</code></td>
                    <td className="px-4 py-2.5 text-xs text-brand-500">{a.entityType} {a.entityId?.slice(0, 8)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex items-center justify-end gap-2 text-sm text-brand-600">
            <span>{data.total} entries</span>
            <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <Button size="sm" variant="secondary" disabled={page * data.limit >= data.total} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </>
      )}
    </>
  );
}

export function SettingsPage() {
  const { data, isLoading } = useAllSettingsQuery();
  const [save, state] = useSetSettingMutation();
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [siteName, setSiteName] = useState('');
  useEffect(() => {
    if (data) {
      setContacts((data.emergencyContacts as EmergencyContact[]) ?? []);
      setSiteName((data.siteName as string) ?? '');
    }
  }, [data]);
  if (isLoading) return <Spinner />;
  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-2 text-lg">Emergency contacts</h2>
          <p className="mb-4 text-sm text-brand-600">Shown at the top of every page and first by the assistant in a crisis. Check each number for every launch region.</p>
          {contacts.map((c, i) => (
            <div key={i} className="mb-2 flex gap-2">
              <input className="input" placeholder="Label" value={c.label} onChange={(e) => setContacts(contacts.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
              <input className="input max-w-[10rem]" placeholder="Number" value={c.number} onChange={(e) => setContacts(contacts.map((x, j) => (j === i ? { ...x, number: e.target.value } : x)))} />
              <Button variant="ghost" onClick={() => setContacts(contacts.filter((_, j) => j !== i))} aria-label="Remove">✕</Button>
            </div>
          ))}
          <div className="mt-3 flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setContacts([...contacts, { label: '', number: '' }])}>Add</Button>
            <Button size="sm" loading={state.isLoading} onClick={() => void save({ key: 'emergencyContacts', value: contacts.filter((c) => c.label && c.number) })}>Save</Button>
          </div>
        </section>
        <section className="card">
          <h2 className="mb-2 text-lg">Site name</h2>
          <p className="mb-4 text-sm text-brand-600">Keep it neutral: it appears in the browser tab and history.</p>
          <TextInput label="Name" value={siteName} onChange={(e) => setSiteName(e.target.value)} maxLength={40} />
          <Button size="sm" loading={state.isLoading} onClick={() => void save({ key: 'siteName', value: siteName })}>Save</Button>
        </section>
      </div>
      {state.error && <Alert tone="error" className="mt-4">{errorMessage(state.error)}</Alert>}
      {state.isSuccess && <Alert tone="success" className="mt-4">Saved.</Alert>}
    </>
  );
}
