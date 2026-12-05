import { BadgeCheck, Pencil, Plus, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useAdminInstitutionsQuery,
  useAdminServicesQuery,
  useCreateFocalPersonMutation,
  useCreateInstitutionMutation,
  useCreateServiceMutation,
  useUpdateInstitutionMutation,
  useUpdateServiceMutation,
  useVerifyInstitutionMutation,
  useVerifyServiceMutation,
  type InstitutionInput,
  type ServiceInput,
} from '../../api/adminApi';
import { errorMessage } from '../../api/baseApi';
import {
  INSTITUTION_TYPES,
  SUPPORT_SERVICE_TYPES,
  VIOLENCE_TYPES,
  type Institution,
  type SupportService,
  type ViolenceType,
} from '../../api/types';
import { useHasRole } from '../../app/hooks';
import { Alert, Badge, Button, Checkbox, EmptyState, Modal, PageHeader, SelectInput, Spinner, TextArea, TextInput, formatDate } from '../../components/kit';

const list = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

function InstitutionForm({ initial, onDone }: { initial?: Institution; onDone: () => void }) {
  const { t } = useTranslation();
  const [create, cState] = useCreateInstitutionMutation();
  const [update, uState] = useUpdateInstitutionMutation();
  const [v, setV] = useState({
    name: initial?.name ?? '',
    type: initial?.type ?? 'POLICE',
    description: initial?.description ?? '',
    region: initial?.region ?? '',
    city: initial?.city ?? '',
    address: initial?.address ?? '',
    phone: initial?.phone ?? '',
    hotline: initial?.hotline ?? '',
    email: initial?.email ?? '',
    website: initial?.website ?? '',
    workingHours: initial?.workingHours ?? '',
    services: initial?.services.join(', ') ?? '',
    languages: initial?.languages.join(', ') ?? 'am, en',
    afterReportSteps: initial?.afterReportSteps?.join('\n') ?? '',
    cost: initial?.cost ?? '',
    priority: initial?.priority ?? 100,
    acceptsReports: initial?.acceptsReports ?? false,
    responseTimeDays: initial?.responseTimeDays ?? 3,
    violenceTypes: initial?.violenceTypes ?? ([...VIOLENCE_TYPES] as ViolenceType[]),
    isActive: initial?.isActive ?? true,
  });
  const set = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));
  const error = cState.error ?? uState.error;
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const body: Partial<InstitutionInput> = {
          ...v,
          description: v.description || undefined,
          address: v.address || undefined,
          phone: v.phone || undefined,
          hotline: v.hotline || undefined,
          email: v.email || undefined,
          website: v.website || undefined,
          workingHours: v.workingHours || undefined,
          services: list(v.services),
          languages: list(v.languages),
          afterReportSteps: v.afterReportSteps.split('\n').map((x) => x.trim()).filter(Boolean),
          cost: v.cost || undefined,
        } as Partial<InstitutionInput>;
        try {
          if (initial) await update({ id: initial.id, ...body }).unwrap();
          else await create(body).unwrap();
          onDone();
        } catch {
          /* shown */
        }
      }}
    >
      <div className="grid gap-x-4 sm:grid-cols-2">
        <TextInput label="Name" value={v.name} onChange={(e) => set({ name: e.target.value })} required />
        <SelectInput label="Type" value={v.type} onChange={(e) => set({ type: e.target.value as Institution['type'] })} options={INSTITUTION_TYPES.map((x) => ({ value: x, label: t(`institutionType.${x}`) }))} />
        <TextInput label={t('common.region')} value={v.region} onChange={(e) => set({ region: e.target.value })} required />
        <TextInput label={t('common.city')} value={v.city} onChange={(e) => set({ city: e.target.value })} required />
        <TextInput label={t('common.address')} value={v.address} onChange={(e) => set({ address: e.target.value })} />
        <TextInput label={t('common.hours')} value={v.workingHours} onChange={(e) => set({ workingHours: e.target.value })} />
        <TextInput label={t('common.phone')} value={v.phone} onChange={(e) => set({ phone: e.target.value })} />
        <TextInput label="Hotline" value={v.hotline} onChange={(e) => set({ hotline: e.target.value })} />
        <TextInput label={t('common.email')} type="email" value={v.email} onChange={(e) => set({ email: e.target.value })} />
        <TextInput label="Website" type="url" value={v.website} onChange={(e) => set({ website: e.target.value })} />
      </div>
      <TextArea label="Description" rows={2} value={v.description} onChange={(e) => set({ description: e.target.value })} />
      <TextInput label="How we can help (comma separated)" hint="Shown to survivors as a checklist, e.g. Free legal advice, Connect to a shelter" value={v.services} onChange={(e) => set({ services: e.target.value })} />
      <TextArea
        label="What happens after someone reports (one step per line)"
        hint="e.g. We read your report within 3 days / We message you here / We agree next steps with you"
        rows={4}
        value={v.afterReportSteps}
        onChange={(e) => set({ afterReportSteps: e.target.value })}
      />
      <div className="grid gap-x-4 sm:grid-cols-2">
        <TextInput label="Languages (codes, comma separated)" value={v.languages} onChange={(e) => set({ languages: e.target.value })} />
        <TextInput label="Cost" hint="e.g. Free" value={v.cost} onChange={(e) => set({ cost: e.target.value })} maxLength={120} />
      </div>
      <p className="label">Handles these situations (used to suggest where to report)</p>
      <div className="mb-4 grid sm:grid-cols-2">
        {VIOLENCE_TYPES.map((x) => (
          <Checkbox key={x} checked={v.violenceTypes.includes(x)} onChange={(c) => set({ violenceTypes: c ? [...v.violenceTypes, x] : v.violenceTypes.filter((y) => y !== x) })} label={t(`violence.${x}`)} />
        ))}
      </div>
      <div className="grid gap-x-4 sm:grid-cols-2">
        <TextInput label="Priority (lower is suggested first)" type="number" min={1} max={1000} value={v.priority} onChange={(e) => set({ priority: Number(e.target.value) })} />
        <TextInput label="Agreed response time (days)" type="number" min={1} max={60} value={v.responseTimeDays} onChange={(e) => set({ responseTimeDays: Number(e.target.value) })} />
      </div>
      <Checkbox checked={v.acceptsReports} onChange={(c) => set({ acceptsReports: c })} label="Receives reports online" hint="Only when the institution has joined and has an active focal person." />
      {initial && <Checkbox checked={v.isActive} onChange={(c) => set({ isActive: c })} label="Active (shown in the directory)" />}
      {error && <Alert tone="error" className="my-3">{errorMessage(error)}</Alert>}
      <Button type="submit" className="mt-3" loading={cState.isLoading || uState.isLoading}>{t('common.save')}</Button>
    </form>
  );
}

function FocalPersonForm({ institution, onDone }: { institution: Institution; onDone: () => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [create, { isLoading, error, isSuccess }] = useCreateFocalPersonMutation();
  if (isSuccess) return <Alert tone="success" title="Focal person account created.">Share the username and temporary password with them privately. They must change the password and set up two-step login at first sign-in.<Button className="mt-3" size="sm" onClick={onDone}>Done</Button></Alert>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); void create({ username, temporaryPassword: password, institutionId: institution.id }); }}>
      <p className="mb-4 text-sm text-brand-700">For <strong>{institution.name}</strong>. This account will only see reports sent to this institution.</p>
      <TextInput label="Username" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} required />
      <TextInput label="Temporary password" hint="At least 10 characters with letters and numbers." value={password} onChange={(e) => setPassword(e.target.value)} required />
      {error && <Alert tone="error" className="mb-3">{errorMessage(error)}</Alert>}
      <Button type="submit" loading={isLoading}>Create account</Button>
    </form>
  );
}

export function InstitutionsAdminPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const { data, isLoading } = useAdminInstitutionsQuery({ search });
  const [verify] = useVerifyInstitutionMutation();
  const [editing, setEditing] = useState<Institution | 'new' | null>(null);
  const [focal, setFocal] = useState<Institution | null>(null);
  const canCreateFocal = useHasRole('INSTITUTION_MANAGER', 'SUPER_ADMIN');
  return (
    <>
      <PageHeader title={t('staff.institutions')} subtitle="Keep details correct: wrong numbers can hurt someone in an emergency. “Verify” records that you checked them today." actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add institution</Button>} />
      <input className="input mb-4 max-w-sm" placeholder={t('common.search')} value={search} onChange={(e) => setSearch(e.target.value)} />
      {isLoading ? <Spinner /> : !data?.items.length ? <EmptyState title="No institutions." /> : (
        <div className="overflow-x-auto rounded-xl border border-brand-100 bg-card">
          <table className="w-full text-sm">
            <thead className="bg-brand-50 text-left text-brand-700">
              <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Place</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Last checked</th><th className="px-4 py-3" /></tr>
            </thead>
            <tbody className="divide-y divide-brand-100">
              {data.items.map((i) => (
                <tr key={i.id} className={i.isActive ? '' : 'opacity-50'}>
                  <td className="px-4 py-3"><p className="font-semibold">{i.name}</p><p className="text-xs text-brand-500">{t(`institutionType.${i.type}`)}</p></td>
                  <td className="px-4 py-3">{i.city}, {i.region}</td>
                  <td className="px-4 py-3 space-x-1">
                    {i.isVerified && <Badge tone="green">Verified</Badge>}
                    {i.acceptsReports && <Badge tone="accent">Online</Badge>}
                    {!i.isActive && <Badge tone="gray">Inactive</Badge>}
                  </td>
                  <td className="px-4 py-3">{formatDate(i.lastCheckedAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" icon={<BadgeCheck className="h-4 w-4" />} onClick={() => void verify(i.id)}>Verify</Button>
                      <Button size="sm" variant="ghost" icon={<Pencil className="h-4 w-4" />} onClick={() => setEditing(i)}>{t('common.edit')}</Button>
                      {canCreateFocal && <Button size="sm" variant="ghost" icon={<UserPlus className="h-4 w-4" />} onClick={() => setFocal(i)}>Focal person</Button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add institution' : 'Edit institution'} wide>
        {editing && <InstitutionForm initial={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />}
      </Modal>
      <Modal open={!!focal} onClose={() => setFocal(null)} title="Create focal person account">
        {focal && <FocalPersonForm institution={focal} onDone={() => setFocal(null)} />}
      </Modal>
    </>
  );
}

function ServiceForm({ initial, onDone }: { initial?: SupportService; onDone: () => void }) {
  const { t } = useTranslation();
  const [create, cState] = useCreateServiceMutation();
  const [update, uState] = useUpdateServiceMutation();
  const [v, setV] = useState({
    type: initial?.type ?? 'HOSPITAL',
    name: initial?.name ?? '',
    description: initial?.description ?? '',
    region: initial?.region ?? '',
    city: initial?.city ?? '',
    address: initial?.address ?? '',
    latitude: initial?.latitude?.toString() ?? '',
    longitude: initial?.longitude?.toString() ?? '',
    phone: initial?.phone ?? '',
    openingHours: initial?.openingHours ?? '',
    postRapeCare: initial?.postRapeCare ?? false,
    isFree: initial?.isFree ?? false,
    services: initial?.services.join(', ') ?? '',
    languages: initial?.languages.join(', ') ?? 'am',
    isActive: initial?.isActive ?? true,
  });
  const set = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));
  const error = cState.error ?? uState.error;
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const body = {
          ...v,
          description: v.description || undefined,
          address: v.address || undefined,
          phone: v.phone || undefined,
          openingHours: v.openingHours || undefined,
          latitude: v.latitude ? Number(v.latitude) : undefined,
          longitude: v.longitude ? Number(v.longitude) : undefined,
          services: list(v.services),
          languages: list(v.languages),
        } as Partial<ServiceInput>;
        try {
          if (initial) await update({ id: initial.id, ...body }).unwrap();
          else await create(body).unwrap();
          onDone();
        } catch {
          /* shown */
        }
      }}
    >
      <div className="grid gap-x-4 sm:grid-cols-2">
        <SelectInput label="Type" value={v.type} onChange={(e) => set({ type: e.target.value as SupportService['type'] })} options={SUPPORT_SERVICE_TYPES.map((x) => ({ value: x, label: t(`serviceType.${x}`) }))} />
        <TextInput label="Name" value={v.name} onChange={(e) => set({ name: e.target.value })} required />
        <TextInput label={t('common.region')} value={v.region} onChange={(e) => set({ region: e.target.value })} required />
        <TextInput label={t('common.city')} value={v.city} onChange={(e) => set({ city: e.target.value })} required />
        <TextInput label={t('common.address')} hint={v.type === 'SHELTER' ? 'Never shown publicly for shelters.' : undefined} value={v.address} onChange={(e) => set({ address: e.target.value })} />
        <TextInput label={t('common.phone')} value={v.phone} onChange={(e) => set({ phone: e.target.value })} />
        <TextInput label="Latitude" value={v.latitude} onChange={(e) => set({ latitude: e.target.value })} />
        <TextInput label="Longitude" value={v.longitude} onChange={(e) => set({ longitude: e.target.value })} />
        <TextInput label={t('common.hours')} value={v.openingHours} onChange={(e) => set({ openingHours: e.target.value })} />
        <TextInput label="Languages (codes)" value={v.languages} onChange={(e) => set({ languages: e.target.value })} />
      </div>
      <TextArea label="Description" rows={2} value={v.description} onChange={(e) => set({ description: e.target.value })} />
      <TextInput label="Services (comma separated)" value={v.services} onChange={(e) => set({ services: e.target.value })} />
      <Checkbox checked={v.postRapeCare} onChange={(c) => set({ postRapeCare: c })} label="Offers post-rape care (PEP, emergency contraception, medical certificate)" />
      <Checkbox checked={v.isFree} onChange={(c) => set({ isFree: c })} label="Free of charge" />
      {initial && <Checkbox checked={v.isActive} onChange={(c) => set({ isActive: c })} label="Active" />}
      {error && <Alert tone="error" className="my-3">{errorMessage(error)}</Alert>}
      <Button type="submit" className="mt-3" loading={cState.isLoading || uState.isLoading}>{t('common.save')}</Button>
    </form>
  );
}

export function ServicesAdminPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const { data, isLoading } = useAdminServicesQuery({ search });
  const [verify] = useVerifyServiceMutation();
  const [editing, setEditing] = useState<SupportService | 'new' | null>(null);
  return (
    <>
      <PageHeader title={t('staff.services')} actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add service</Button>} />
      <input className="input mb-4 max-w-sm" placeholder={t('common.search')} value={search} onChange={(e) => setSearch(e.target.value)} />
      {isLoading ? <Spinner /> : !data?.items.length ? <EmptyState title="No services." /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {data.items.map((s) => (
            <div key={s.id} className={`card ${s.isActive ? '' : 'opacity-50'}`}>
              <div className="mb-1 flex flex-wrap gap-1.5">
                <Badge>{t(`serviceType.${s.type}`)}</Badge>
                {s.postRapeCare && <Badge tone="accent">Post-rape care</Badge>}
                {s.isVerified && <Badge tone="green">Verified</Badge>}
              </div>
              <p className="font-semibold">{s.name}</p>
              <p className="text-sm text-brand-600">{s.city}, {s.region} · {s.phone ?? '—'} · checked {formatDate(s.lastCheckedAt)}</p>
              <div className="mt-2 flex gap-1">
                <Button size="sm" variant="ghost" icon={<BadgeCheck className="h-4 w-4" />} onClick={() => void verify(s.id)}>Verify</Button>
                <Button size="sm" variant="ghost" icon={<Pencil className="h-4 w-4" />} onClick={() => setEditing(s)}>{t('common.edit')}</Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add service' : 'Edit service'} wide>
        {editing && <ServiceForm initial={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />}
      </Modal>
    </>
  );
}
