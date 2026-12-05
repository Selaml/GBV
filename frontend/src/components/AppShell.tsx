import {
  Bell,
  BookOpen,
  CalendarHeart,
  ChevronsUpDown,
  FileText,
  HandHeart,
  Home,
  Hospital,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  MessagesSquare,
  PenLine,
  Send,
  Settings,
  Stethoscope,
  User,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useNotificationsQuery } from '../api/authApi';
import { useConversationsQuery } from '../api/reportsApi';
import { STAFF_ROLES } from '../api/types';
import { useAppDispatch, useSession } from '../app/hooks';
import { wipeAll } from '../app/store';
import { ChatLauncher } from './Chat';
import { cx } from './kit';
import { LanguageSwitcher, Logo } from './Layout';
import { EmergencyBar, IdleSignOut, NeutralTitle, QuickExitButton } from './safety';
import { ThemeToggle } from './theme';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar';

export interface ShellItem {
  to: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
  end?: boolean;
}
export interface ShellGroup {
  label: string;
  items: ShellItem[];
}

/** Closes the mobile sidebar after choosing a page. */
function CloseOnNavigate() {
  const { setOpenMobile } = useSidebar();
  const location = useLocation();
  useEffect(() => setOpenMobile(false), [location.pathname, setOpenMobile]);
  return null;
}

function NavItem({ item }: { item: ShellItem }) {
  const location = useLocation();
  const active = item.end ? location.pathname === item.to : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={active}
        tooltip={item.label}
        render={<NavLink to={item.to} end={item.end} />}
        className="h-8 rounded-md text-[13px] font-medium text-muted-foreground hover:text-foreground data-active:bg-sidebar-accent data-active:text-foreground [&_svg]:size-4"
      >
        <item.icon />
        <span>{item.label}</span>
      </SidebarMenuButton>
      {!!item.badge && <SidebarMenuBadge className="rounded-md bg-primary px-1.5 text-[11px] font-medium text-primary-foreground">{item.badge}</SidebarMenuBadge>}
    </SidebarMenuItem>
  );
}

function useSignOut() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  return () => {
    dispatch(wipeAll());
    navigate('/');
  };
}

function UserMenu({ extra }: { extra?: ReactNode }) {
  const { t } = useTranslation();
  const { user } = useSession();
  const signOut = useSignOut();
  if (!user) return null;
  const reference = user.kind === 'REFERENCE';
  const name = reference ? t('auth.privateAccount') : user.username;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <SidebarMenuButton size="lg" className="rounded-xl data-popup-open:bg-sidebar-accent">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-foreground text-xs font-semibold text-background">
              {reference ? <KeyRound className="size-4" /> : name.slice(0, 1).toUpperCase()}
            </span>
            <span className="grid flex-1 text-left leading-tight">
              <span className="truncate text-[13px] font-medium">{name}</span>
              <span className="truncate text-xs text-muted-foreground">{reference ? t('shell.signedInWithCode') : t('shell.signedIn')}</span>
            </span>
            <ChevronsUpDown className="ml-auto size-4 text-muted-foreground" />
          </SidebarMenuButton>
        }
      />
      <DropdownMenuContent side="top" align="start" className="w-60 rounded-xl">
        <DropdownMenuLabel className="text-xs text-muted-foreground">{name}</DropdownMenuLabel>
        {extra}
        <DropdownMenuItem render={<Link to="/my/settings" />}>
          <Settings /> {t('mySpace.settings')}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={signOut}>
          <LogOut /> {t('nav.signOut')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Sidebar frame shared by the survivor app, the therapist area and the staff portal. */
export function SidebarShell({
  groups,
  title,
  headerRight,
  banner,
  idleMinutes = 10,
  children,
}: {
  groups: ShellGroup[];
  title?: ReactNode;
  headerRight?: ReactNode;
  banner?: ReactNode;
  idleMinutes?: number;
  children: ReactNode;
}) {
  return (
    <SidebarProvider>
      <NeutralTitle />
      <IdleSignOut minutes={idleMinutes} />
      <CloseOnNavigate />
      <Sidebar collapsible="icon" className="border-r border-sidebar-border">
        <SidebarHeader className="px-3 pt-3 pb-1">
          <div className="flex items-center justify-between group-data-[collapsible=icon]:justify-center">
            <div className="group-data-[collapsible=icon]:hidden">
              <Logo />
            </div>
          </div>
        </SidebarHeader>
        <SidebarContent className="px-1">
          {groups.map((g) => (
            <SidebarGroup key={g.label}>
              <SidebarGroupLabel className="h-7 text-xs font-medium text-muted-foreground">{g.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="gap-0.5">
                  {g.items.map((i) => (
                    <NavItem key={i.to} item={i} />
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>
        <SidebarFooter className="gap-2 p-3">
          <div className="flex items-center gap-1 group-data-[collapsible=icon]:flex-col">
            <ThemeToggle />
            <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
              <LanguageSwitcher compact />
            </div>
          </div>
          <SidebarMenu>
            <SidebarMenuItem>
              <UserMenu />
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>
      <SidebarInset className="min-w-0 bg-background">
        <EmergencyBar />
        {banner}
        <header className="sticky top-0 z-20 flex h-12 items-center gap-2 border-b border-border bg-background/80 px-3 backdrop-blur-md sm:px-4">
          <SidebarTrigger className="size-8 rounded-md text-muted-foreground" />
          <div className="h-4 w-px bg-border" />
          <div className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{title}</div>
          <div className="flex items-center gap-2">
            {headerRight}
            <QuickExitButton inline />
          </div>
        </header>
        <main className="flex-1 pb-28">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}

function BellLink() {
  const { data } = useNotificationsQuery(undefined, { pollingInterval: 60_000 });
  return (
    <Link to="/notifications" className="relative flex size-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground" aria-label="Updates">
      <Bell className="size-4" />
      {!!data?.unread && (
        <span className="absolute top-0.5 right-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-semibold text-primary-foreground">{data.unread}</span>
      )}
    </Link>
  );
}

/** Page title in the top bar, from the current address. */
function usePageTitle() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const map: [string, string][] = [
    ['/my/reports', t('mySpace.reports')],
    ['/my/messages', t('mySpace.messages')],
    ['/my/sessions', t('mySpace.sessions')],
    ['/my/support', t('mySpace.support')],
    ['/my/stories', t('mySpace.stories')],
    ['/my/settings', t('mySpace.settings')],
    ['/my', t('shell.overview')],
    ['/notifications', t('nav.notifications')],
    ['/report', t('report.title')],
    ['/therapy', t('nav.therapy')],
    ['/therapist', t('nav.therapistArea')],
    ['/guidance', t('nav.guidance')],
    ['/directory', t('nav.directory')],
    ['/support', t('mySpace.support')],
    ['/ask', t('nav.assistant')],
    ['/community', t('nav.community')],
    ['/events', t('nav.events')],
  ];
  if (pathname === '/') return t('shell.home');
  return map.find(([p]) => pathname === p || pathname.startsWith(`${p}/`))?.[1] ?? '';
}

/** The signed-in survivor's app: sidebar with everything in one place. */
export function AppShell() {
  const { t } = useTranslation();
  const { user } = useSession();
  const title = usePageTitle();
  const { data: convos } = useConversationsQuery(undefined, { pollingInterval: 30_000, skipPollingIfUnfocused: true });
  const unread = convos?.reduce((n, c) => n + c.unread, 0) ?? 0;
  const isStaff = !!user?.roles.some((r) => STAFF_ROLES.includes(r));
  const isTherapist = !!user?.roles.includes('THERAPIST');

  const groups: ShellGroup[] = [
    {
      label: t('shell.mySpace'),
      items: [
        { to: '/my', label: t('shell.overview'), icon: Home, end: true },
        { to: '/my/reports', label: t('mySpace.reports'), icon: FileText },
        { to: '/my/messages', label: t('mySpace.messages'), icon: MessagesSquare, badge: unread },
        { to: '/my/sessions', label: t('mySpace.sessions'), icon: CalendarHeart },
        { to: '/my/support', label: t('mySpace.support'), icon: HandHeart },
        { to: '/my/stories', label: t('mySpace.stories'), icon: PenLine },
      ],
    },
    {
      label: t('nav.getHelp'),
      items: [
        { to: '/report', label: t('shell.newReport'), icon: Send },
        { to: '/therapy', label: t('nav.therapy'), icon: Stethoscope },
        { to: '/guidance', label: t('nav.guidance'), icon: BookOpen },
        { to: '/directory', label: t('nav.directory'), icon: Hospital },
        { to: '/ask', label: t('nav.assistant'), icon: MessageCircle },
        { to: '/community', label: t('nav.communityGroup'), icon: User },
      ],
    },
    ...(isTherapist || isStaff
      ? [
          {
            label: t('shell.work'),
            items: [
              ...(isTherapist ? [{ to: '/therapist', label: t('nav.therapistArea'), icon: Stethoscope }] : []),
              ...(isStaff ? [{ to: '/staff', label: t('nav.staffPortal'), icon: LayoutDashboard }] : []),
            ],
          },
        ]
      : []),
  ];

  return (
    <SidebarShell
      groups={groups}
      title={title}
      headerRight={
        <>
          <BellLink />
          <Link to="/report" className="hidden h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-[13px] font-medium text-primary-foreground transition hover:bg-primary/90 sm:inline-flex">
            <Send className="size-3.5" /> {t('nav.report')}
          </Link>
        </>
      }
    >
      <div className={cx('animate-in fade-in-0 duration-200')}>
        <Outlet />
      </div>
      <ChatLauncher />
    </SidebarShell>
  );
}
