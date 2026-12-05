import {
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  ClipboardList,
  Coins,
  FileClock,
  HandHeart,
  HeartHandshake,
  Home,
  Hospital,
  Inbox,
  MessageSquareWarning,
  Settings,
  ShieldCheck,
  Stethoscope,
  UserPlus,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import type { Role } from '../api/types';
import { useSession } from '../app/hooks';
import { SidebarShell, type ShellGroup } from './AppShell';

interface NavItem {
  to: string;
  labelKey: string;
  icon: LucideIcon;
  roles: Role[];
}

/** Each staff member sees only the sections their role allows. */
export const STAFF_NAV: NavItem[] = [
  { to: '/staff', labelKey: 'staff.dashboard', icon: BarChart3, roles: ['ANALYST', 'SUPER_ADMIN', 'INSTITUTION_MANAGER'] },
  { to: '/staff/inbox', labelKey: 'staff.inbox', icon: Inbox, roles: ['FOCAL_PERSON'] },
  { to: '/staff/assisted', labelKey: 'staff.assisted', icon: UserPlus, roles: ['ADMIN_REPRESENTATIVE'] },
  { to: '/staff/alerts', labelKey: 'staff.alerts', icon: FileClock, roles: ['INSTITUTION_MANAGER'] },
  { to: '/staff/institutions', labelKey: 'staff.institutions', icon: Building2, roles: ['DIRECTORY_MANAGER', 'INSTITUTION_MANAGER'] },
  { to: '/staff/services', labelKey: 'staff.services', icon: Hospital, roles: ['DIRECTORY_MANAGER'] },
  { to: '/staff/guidance', labelKey: 'staff.guidance', icon: BookOpen, roles: ['CONTENT_EDITOR', 'CONTENT_REVIEWER'] },
  { to: '/staff/therapists', labelKey: 'staff.therapists', icon: Stethoscope, roles: ['THERAPIST_MANAGER'] },
  { to: '/staff/donations', labelKey: 'staff.donations', icon: HandHeart, roles: ['DONATION_OFFICER', 'SOCIAL_WORKER'] },
  { to: '/staff/offers', labelKey: 'staff.offers', icon: HeartHandshake, roles: ['DONATION_OFFICER', 'SOCIAL_WORKER'] },
  { to: '/staff/fund', labelKey: 'staff.fund', icon: Coins, roles: ['DONATION_OFFICER'] },
  { to: '/staff/moderation', labelKey: 'staff.moderation', icon: MessageSquareWarning, roles: ['MODERATOR'] },
  { to: '/staff/events', labelKey: 'staff.events', icon: CalendarDays, roles: ['EVENT_MANAGER'] },
  { to: '/staff/users', labelKey: 'staff.users', icon: Users, roles: ['SUPER_ADMIN'] },
  { to: '/staff/audit', labelKey: 'staff.audit', icon: ClipboardList, roles: ['SUPER_ADMIN'] },
  { to: '/staff/settings', labelKey: 'staff.settings', icon: Settings, roles: ['SUPER_ADMIN'] },
];

/** Staff portal: the same sidebar app frame, with each person's sections. */
export function StaffLayout() {
  const { t } = useTranslation();
  const { user } = useSession();
  const location = useLocation();
  const items = STAFF_NAV.filter((i) => user && i.roles.some((r) => user.roles.includes(r)));
  const current = [...items].sort((x, y) => y.to.length - x.to.length).find((i) => location.pathname === i.to || location.pathname.startsWith(`${i.to}/`));
  const groups: ShellGroup[] = [
    { label: t('staff.portal'), items: items.map((i) => ({ to: i.to, label: t(i.labelKey), icon: i.icon, end: i.to === '/staff' })) },
    { label: t('shell.site'), items: [{ to: '/', label: t('shell.backToSite'), icon: Home, end: true }] },
  ];
  return (
    <SidebarShell
      groups={groups}
      idleMinutes={15}
      title={current ? t(current.labelKey) : t('staff.portal')}
      headerRight={
        <span className="hidden items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700 md:inline-flex">
          <ShieldCheck className="size-3.5" aria-hidden /> {t('shell.staffLogged')}
        </span>
      }
    >
      <div className="px-4 py-8 sm:px-8">
        <Outlet />
      </div>
    </SidebarShell>
  );
}

/** Sends staff to the first section they may use. */
export function StaffHome() {
  const { user } = useSession();
  const first = STAFF_NAV.find((i) => user && i.roles.some((r) => user.roles.includes(r)));
  const navigate = useNavigate();
  useEffect(() => {
    if (first && first.to !== '/staff') navigate(first.to, { replace: true });
  }, [first, navigate]);
  return null;
}
