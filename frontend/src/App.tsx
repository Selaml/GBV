import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, RouterProvider, useParams } from 'react-router-dom';
import type { Role } from './api/types';
import { useHasRole } from './app/hooks';
import { RequireAuth, RequireRole } from './components/Guards';
import { LanguageSync } from './components/Layout';
import { SiteLayout } from './components/SiteLayout';
import { ThemeSync } from './components/theme';
import { Toaster } from './components/ui/sonner';
import { TooltipProvider } from './components/ui/tooltip';
import { Spinner } from './components/kit';
import HomePage from './pages/public/HomePage';

// Everything except the home page is loaded on demand: smaller first download on slow connections.
function named<M, K extends keyof M>(loader: () => Promise<M>, name: K) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return lazy(() => loader().then((m) => ({ default: m[name] as M[K] & React.ComponentType<any> })));
}

const GuidanceListPage = named(() => import('./pages/public/GuidancePages'), 'GuidanceListPage');
const GuidanceDetailPage = named(() => import('./pages/public/GuidancePages'), 'GuidanceDetailPage');
const DirectoryPage = lazy(() => import('./pages/public/DirectoryPage'));
const AssistantPage = lazy(() => import('./pages/public/AssistantPage'));
const ReportWizard = lazy(() => import('./pages/report/ReportWizard'));
const TrackPage = named(() => import('./pages/report/TrackPages'), 'TrackPage');
const ReportDetailPage = named(() => import('./pages/report/TrackPages'), 'ReportDetailPage');
const MyReportsPage = named(() => import('./pages/report/TrackPages'), 'MyReportsPage');
const TherapyPage = named(() => import('./pages/therapy/TherapyPages'), 'TherapyPage');
const TherapistDetailPage = named(() => import('./pages/therapy/TherapyPages'), 'TherapistDetailPage');
const ManageBookingPage = named(() => import('./pages/therapy/TherapyPages'), 'ManageBookingPage');
const BookingRedirect = named(() => import('./pages/therapy/TherapyPages'), 'BookingRedirect');
const BookingDetailPage = named(() => import('./pages/therapy/TherapyPages'), 'BookingDetailPage');
const MySessionsPage = named(() => import('./pages/therapy/TherapyPages'), 'MySessionsPage');
const SessionRoom = lazy(() => import('./pages/therapy/SessionRoom'));
const GroupSessionRoom = named(() => import('./pages/therapy/SessionRoom'), 'GroupSessionRoom');
const TherapistApplyPage = named(() => import('./pages/therapy/TherapistArea'), 'TherapistApplyPage');
const TherapistDashboard = named(() => import('./pages/therapy/TherapistArea'), 'TherapistDashboard');
const CommunityPage = named(() => import('./pages/community/CommunityPages'), 'CommunityPage');
const StoryPage = named(() => import('./pages/community/CommunityPages'), 'StoryPage');
const WriteStoryPage = named(() => import('./pages/community/CommunityPages'), 'WriteStoryPage');
const MyStoriesPage = named(() => import('./pages/community/CommunityPages'), 'MyStoriesPage');
const EventsPage = named(() => import('./pages/community/EventsPages'), 'EventsPage');
const EventDetailPage = named(() => import('./pages/community/EventsPages'), 'EventDetailPage');
const SubmitEventPage = named(() => import('./pages/community/EventsPages'), 'SubmitEventPage');
const SupportPage = named(() => import('./pages/support/SupportPages'), 'SupportPage');
const ApplySupportPage = named(() => import('./pages/support/SupportPages'), 'ApplySupportPage');
const MySupportPage = named(() => import('./pages/support/SupportPages'), 'MySupportPage');
const OfferHelpPage = named(() => import('./pages/support/OfferPages'), 'OfferHelpPage');
const ProviderPage = named(() => import('./pages/support/OfferPages'), 'ProviderPage');
const OffersAdminPage = named(() => import('./pages/staff/HelpAdmin'), 'OffersAdminPage');
const LoginPage = named(() => import('./pages/account/AuthPages'), 'LoginPage');
const RegisterPage = named(() => import('./pages/account/AuthPages'), 'RegisterPage');
const TwoFactorSetupPage = named(() => import('./pages/account/AuthPages'), 'TwoFactorSetupPage');
const ChangePasswordPage = named(() => import('./pages/account/AuthPages'), 'ChangePasswordPage');
const AccountPage = named(() => import('./pages/account/AccountPages'), 'AccountPage');
const MySpaceLayout = named(() => import('./pages/account/AccountPages'), 'MySpaceLayout');
const MessagesPage = named(() => import('./pages/account/MessagesPage'), 'MessagesPage');
const OverviewPage = named(() => import('./pages/account/OverviewPage'), 'OverviewPage');
const NotificationsPage = named(() => import('./pages/account/AccountPages'), 'NotificationsPage');

const StaffLayout = named(() => import('./components/StaffLayout'), 'StaffLayout');
const StaffHome = named(() => import('./components/StaffLayout'), 'StaffHome');
const StaffDashboardPage = named(() => import('./pages/staff/ReportsStaffPages'), 'StaffDashboardPage');
const InboxPage = named(() => import('./pages/staff/ReportsStaffPages'), 'InboxPage');
const InboxDetailPage = named(() => import('./pages/staff/ReportsStaffPages'), 'InboxDetailPage');
const AssistedListPage = named(() => import('./pages/staff/ReportsStaffPages'), 'AssistedListPage');
const AlertsPage = named(() => import('./pages/staff/ReportsStaffPages'), 'AlertsPage');
const InstitutionsAdminPage = named(() => import('./pages/staff/DirectoryAdmin'), 'InstitutionsAdminPage');
const ServicesAdminPage = named(() => import('./pages/staff/DirectoryAdmin'), 'ServicesAdminPage');
const GuidanceAdminPage = named(() => import('./pages/staff/ContentAdmin'), 'GuidanceAdminPage');
const TherapistsAdminPage = named(() => import('./pages/staff/ContentAdmin'), 'TherapistsAdminPage');
const DonationsAdminPage = named(() => import('./pages/staff/OperationsAdmin'), 'DonationsAdminPage');
const FundAdminPage = named(() => import('./pages/staff/OperationsAdmin'), 'FundAdminPage');
const ModerationPage = named(() => import('./pages/staff/OperationsAdmin'), 'ModerationPage');
const EventsAdminPage = named(() => import('./pages/staff/OperationsAdmin'), 'EventsAdminPage');
const UsersPage = named(() => import('./pages/staff/SystemAdmin'), 'UsersPage');
const AuditPage = named(() => import('./pages/staff/SystemAdmin'), 'AuditPage');
const SettingsPage = named(() => import('./pages/staff/SystemAdmin'), 'SettingsPage');

function OldReportLink() {
  const { id = '' } = useParams();
  return <Navigate to={`/my/reports/${id}`} replace />;
}

const page = (node: ReactNode) => <Suspense fallback={<Spinner />}>{node}</Suspense>;
const auth = (node: ReactNode) => <RequireAuth>{page(node)}</RequireAuth>;

const router = createBrowserRouter([
  {
    element: <SiteLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/guidance', element: page(<GuidanceListPage />) },
      { path: '/guidance/:category', element: page(<GuidanceDetailPage />) },
      { path: '/directory', element: page(<DirectoryPage />) },
      { path: '/ask', element: page(<AssistantPage />) },
      { path: '/report', element: page(<ReportWizard />) },
      // Old "follow a report" links: sent reports are reached by signing in (code + PIN).
      { path: '/track', element: page(<TrackPage />) },
      { path: '/reports/:id', element: <OldReportLink /> },
      { path: '/therapy', element: page(<TherapyPage />) },
      { path: '/therapy/apply', element: page(<TherapistApplyPage />) },
      { path: '/therapy/:id', element: page(<TherapistDetailPage />) },
      { path: '/sessions/manage', element: page(<ManageBookingPage />) },
      { path: '/sessions/:id', element: page(<BookingRedirect />) },
      { path: '/sessions/:id/room', element: auth(<SessionRoom />) },
      { path: '/groups/session/:id', element: auth(<GroupSessionRoom />) },
      { path: '/support', element: page(<SupportPage />) },
      { path: '/support/apply', element: auth(<ApplySupportPage />) },
      { path: '/offer-help', element: page(<OfferHelpPage />) },
      { path: '/provider/:token', element: page(<ProviderPage />) },
      { path: '/community', element: page(<CommunityPage />) },
      { path: '/community/write', element: auth(<WriteStoryPage />) },
      { path: '/community/:id', element: page(<StoryPage />) },
      { path: '/events', element: page(<EventsPage />) },
      { path: '/events/submit', element: page(<SubmitEventPage />) },
      { path: '/events/:id', element: page(<EventDetailPage />) },
      { path: '/login', element: page(<LoginPage />) },
      { path: '/register', element: page(<RegisterPage />) },
      { path: '/account', element: <Navigate to="/my/settings" replace /> },
      { path: '/account/password', element: auth(<ChangePasswordPage />) },
      { path: '/account/two-factor', element: auth(<TwoFactorSetupPage />) },
      { path: '/notifications', element: auth(<NotificationsPage />) },
      {
        // "My space": everything linked to the account, behind sign-in (password or code + PIN).
        path: '/my',
        element: auth(<MySpaceLayout />),
        children: [
          { index: true, element: page(<OverviewPage />) },
          { path: 'reports', element: page(<MyReportsPage />) },
          { path: 'reports/:id', element: page(<ReportDetailPage />) },
          { path: 'messages', element: page(<MessagesPage />) },
          { path: 'messages/:reportId/:recipientId', element: page(<MessagesPage />) },
          { path: 'sessions', element: page(<MySessionsPage />) },
          { path: 'sessions/:id', element: page(<BookingDetailPage />) },
          { path: 'groups', element: <Navigate to="/my/sessions" replace /> },
          { path: 'support', element: page(<MySupportPage />) },
          { path: 'stories', element: page(<MyStoriesPage />) },
          { path: 'settings', element: page(<AccountPage />) },
        ],
      },
      {
        path: '/therapist',
        element: <RequireRole roles={['THERAPIST']}>{page(<TherapistDashboard />)}</RequireRole>,
      },
      {
        path: '/therapist/group-session/:id',
        element: <RequireRole roles={['THERAPIST']}>{page(<GroupSessionRoom asHost />)}</RequireRole>,
      },
      {
        path: '/therapist/session/:id',
        element: <RequireRole roles={['THERAPIST']}>{page(<SessionRoom asTherapist />)}</RequireRole>,
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
  {
    path: '/staff',
    element: (
      <RequireRole
        roles={[
          'FOCAL_PERSON',
          'ADMIN_REPRESENTATIVE',
          'INSTITUTION_MANAGER',
          'DIRECTORY_MANAGER',
          'CONTENT_EDITOR',
          'CONTENT_REVIEWER',
          'THERAPIST_MANAGER',
          'SOCIAL_WORKER',
          'DONATION_OFFICER',
          'MODERATOR',
          'EVENT_MANAGER',
          'ANALYST',
          'SUPER_ADMIN',
        ]}
      >
        {page(<StaffLayout />)}
      </RequireRole>
    ),
    children: [
      {
        index: true,
        element: (
          <>
            {page(<StaffHome />)}
            <RoleOnly roles={['ANALYST', 'SUPER_ADMIN', 'INSTITUTION_MANAGER']}>{page(<StaffDashboardPage />)}</RoleOnly>
          </>
        ),
      },
      { path: 'inbox', element: <RequireRole roles={['FOCAL_PERSON']}>{page(<InboxPage />)}</RequireRole> },
      { path: 'inbox/:id', element: <RequireRole roles={['FOCAL_PERSON']}>{page(<InboxDetailPage />)}</RequireRole> },
      { path: 'assisted', element: <RequireRole roles={['ADMIN_REPRESENTATIVE']}>{page(<AssistedListPage />)}</RequireRole> },
      { path: 'assisted/new', element: <RequireRole roles={['ADMIN_REPRESENTATIVE']}>{page(<ReportWizard assisted />)}</RequireRole> },
      { path: 'assisted/:id', element: <RequireRole roles={['ADMIN_REPRESENTATIVE']}>{page(<ReportDetailPage staffView />)}</RequireRole> },
      { path: 'alerts', element: <RequireRole roles={['INSTITUTION_MANAGER']}>{page(<AlertsPage />)}</RequireRole> },
      { path: 'institutions', element: <RequireRole roles={['DIRECTORY_MANAGER', 'INSTITUTION_MANAGER']}>{page(<InstitutionsAdminPage />)}</RequireRole> },
      { path: 'services', element: <RequireRole roles={['DIRECTORY_MANAGER']}>{page(<ServicesAdminPage />)}</RequireRole> },
      { path: 'guidance', element: <RequireRole roles={['CONTENT_EDITOR', 'CONTENT_REVIEWER']}>{page(<GuidanceAdminPage />)}</RequireRole> },
      { path: 'therapists', element: <RequireRole roles={['THERAPIST_MANAGER']}>{page(<TherapistsAdminPage />)}</RequireRole> },
      { path: 'donations', element: <RequireRole roles={['DONATION_OFFICER', 'SOCIAL_WORKER']}>{page(<DonationsAdminPage />)}</RequireRole> },
      { path: 'offers', element: <RequireRole roles={['DONATION_OFFICER', 'SOCIAL_WORKER']}>{page(<OffersAdminPage />)}</RequireRole> },
      { path: 'fund', element: <RequireRole roles={['DONATION_OFFICER']}>{page(<FundAdminPage />)}</RequireRole> },
      { path: 'moderation', element: <RequireRole roles={['MODERATOR']}>{page(<ModerationPage />)}</RequireRole> },
      { path: 'events', element: <RequireRole roles={['EVENT_MANAGER']}>{page(<EventsAdminPage />)}</RequireRole> },
      { path: 'users', element: <RequireRole roles={['SUPER_ADMIN']}>{page(<UsersPage />)}</RequireRole> },
      { path: 'audit', element: <RequireRole roles={['SUPER_ADMIN']}>{page(<AuditPage />)}</RequireRole> },
      { path: 'settings', element: <RequireRole roles={['SUPER_ADMIN']}>{page(<SettingsPage />)}</RequireRole> },
    ],
  },
]);


/** Renders children only for the given roles, without an error message. */
function RoleOnly({ roles, children }: { roles: Role[]; children: ReactNode }) {
  return useHasRole(...roles) ? <>{children}</> : null;
}

export default function App() {
  return (
    <>
      <LanguageSync />
      <ThemeSync />
      <TooltipProvider>
        <RouterProvider router={router} />
      </TooltipProvider>
      <Toaster position="top-center" richColors />
    </>
  );
}
