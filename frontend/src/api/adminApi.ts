import { baseApi } from './baseApi';
import type { EventInput } from './communityApi';
import { clean, type InstitutionQuery, type ServiceQuery } from './publicApi';
import type {
  AuditEntry,
  BannedWord,
  ContentReportItem,
  DonationStatus,
  EmergencyContact,
  FundTransaction,
  GuidanceArticle,
  GuidanceContent,
  Institution,
  ModComment,
  ModPost,
  Page,
  PlatformEvent,
  PublicUser,
  Role,
  StaffApplication,
  Stats,
  SupportService,
  TherapistProfile,
  ViolenceType,
} from './types';

export type InstitutionInput = Omit<Institution, 'id' | 'isVerified' | 'lastCheckedAt' | 'isActive'> & { isActive?: boolean };
export type ServiceInput = Omit<SupportService, 'id' | 'isVerified' | 'lastCheckedAt' | 'isActive'> & { isActive?: boolean };

/** Staff portal endpoints. Each is protected on the server by role. */
export const adminApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    // ---- users & audit (super admin)
    users: b.query<Page<PublicUser>, { search?: string; role?: Role | ''; staffOnly?: boolean; page?: number }>({
      query: (q) => ({ url: '/admin/users', params: clean(q) }),
      providesTags: ['Users'],
    }),
    createStaff: b.mutation<PublicUser, { username: string; temporaryPassword: string; roles: Role[]; institutionId?: string }>({
      query: (body) => ({ url: '/admin/users/staff', method: 'POST', body }),
      invalidatesTags: ['Users'],
    }),
    createFocalPerson: b.mutation<PublicUser, { username: string; temporaryPassword: string; institutionId: string }>({
      query: (body) => ({ url: '/admin/users/focal-person', method: 'POST', body }),
      invalidatesTags: ['Users'],
    }),
    updateRoles: b.mutation<PublicUser, { id: string; roles: Role[]; institutionId?: string | null }>({
      query: ({ id, ...body }) => ({ url: `/admin/users/${id}/roles`, method: 'PATCH', body }),
      invalidatesTags: ['Users'],
    }),
    setUserActive: b.mutation<PublicUser, { id: string; isActive: boolean }>({
      query: ({ id, isActive }) => ({ url: `/admin/users/${id}/active`, method: 'PATCH', body: { isActive } }),
      invalidatesTags: ['Users'],
    }),
    resetUserPassword: b.mutation<{ ok: true }, { id: string; temporaryPassword: string }>({
      query: ({ id, temporaryPassword }) => ({ url: `/admin/users/${id}/reset-password`, method: 'POST', body: { temporaryPassword } }),
    }),
    resetUserTwoFactor: b.mutation<{ ok: true }, string>({
      query: (id) => ({ url: `/admin/users/${id}/reset-2fa`, method: 'POST' }),
      invalidatesTags: ['Users'],
    }),
    audit: b.query<Page<AuditEntry>, { page?: number; action?: string }>({
      query: (q) => ({ url: '/admin/audit', params: clean(q) }),
    }),
    allSettings: b.query<Record<string, unknown>, void>({ query: () => '/settings', providesTags: ['Settings'] }),
    setSetting: b.mutation<unknown, { key: 'emergencyContacts'; value: EmergencyContact[] } | { key: 'siteName'; value: string }>({
      query: ({ key, value }) => ({ url: `/settings/${key}`, method: 'PUT', body: { value } }),
      invalidatesTags: ['Settings'],
    }),
    stats: b.query<Stats, void>({ query: () => '/admin/stats' }),

    // ---- directory
    adminInstitutions: b.query<Page<Institution>, InstitutionQuery>({
      query: (q) => ({ url: '/admin/institutions', params: clean({ limit: 100, ...q }) }),
      providesTags: ['Institutions'],
    }),
    createInstitution: b.mutation<Institution, Partial<InstitutionInput>>({
      query: (body) => ({ url: '/admin/institutions', method: 'POST', body }),
      invalidatesTags: ['Institutions'],
    }),
    updateInstitution: b.mutation<Institution, { id: string } & Partial<InstitutionInput>>({
      query: ({ id, ...body }) => ({ url: `/admin/institutions/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Institutions'],
    }),
    verifyInstitution: b.mutation<Institution, string>({
      query: (id) => ({ url: `/admin/institutions/${id}/verify`, method: 'POST' }),
      invalidatesTags: ['Institutions'],
    }),
    adminServices: b.query<Page<SupportService>, ServiceQuery>({
      query: (q) => ({ url: '/admin/support-services', params: clean({ limit: 100, ...q }) }),
      providesTags: ['Services'],
    }),
    createService: b.mutation<SupportService, Partial<ServiceInput>>({
      query: (body) => ({ url: '/admin/support-services', method: 'POST', body }),
      invalidatesTags: ['Services'],
    }),
    updateService: b.mutation<SupportService, { id: string } & Partial<ServiceInput>>({
      query: ({ id, ...body }) => ({ url: `/admin/support-services/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Services'],
    }),
    verifyService: b.mutation<SupportService, string>({
      query: (id) => ({ url: `/admin/support-services/${id}/verify`, method: 'POST' }),
      invalidatesTags: ['Services'],
    }),

    // ---- guidance
    adminGuidance: b.query<GuidanceArticle[], void>({ query: () => '/admin/guidance', providesTags: ['Guidance'] }),
    createGuidance: b.mutation<GuidanceArticle, { category: ViolenceType; language: string; draft: GuidanceContent }>({
      query: (body) => ({ url: '/admin/guidance', method: 'POST', body }),
      invalidatesTags: ['Guidance'],
    }),
    updateGuidance: b.mutation<GuidanceArticle, { id: string; draft: GuidanceContent }>({
      query: ({ id, draft }) => ({ url: `/admin/guidance/${id}`, method: 'PATCH', body: { draft } }),
      invalidatesTags: ['Guidance'],
    }),
    guidanceAction: b.mutation<GuidanceArticle, { id: string; action: 'submit' | 'approve' | 'reject'; note?: string }>({
      query: ({ id, action, note }) => ({ url: `/admin/guidance/${id}/${action}`, method: 'POST', body: { note } }),
      invalidatesTags: ['Guidance'],
    }),

    // ---- therapist applications
    therapistApplications: b.query<TherapistProfile[], string>({
      query: (status) => ({ url: '/admin/therapists', params: status ? { status } : undefined }),
      providesTags: ['Therapists'],
    }),
    reviewTherapist: b.mutation<TherapistProfile, { id: string; approve: boolean; note?: string }>({
      query: ({ id, approve, note }) => ({ url: `/admin/therapists/${id}/${approve ? 'approve' : 'reject'}`, method: 'POST', body: { note } }),
      invalidatesTags: ['Therapists'],
    }),

    // ---- donations
    staffApplications: b.query<StaffApplication[], DonationStatus | ''>({
      query: (status) => ({ url: '/admin/donations/applications', params: status ? { status } : undefined }),
      providesTags: ['Donations'],
    }),
    socialWorkers: b.query<{ id: string; username: string }[], void>({ query: () => '/admin/donations/social-workers' }),
    donationAction: b.mutation<
      StaffApplication,
      | { id: string; action: 'assign'; socialWorkerId: string }
      | { id: string; action: 'verify'; verified: boolean; note: string }
      | { id: string; action: 'approve'; amountApproved?: number; reason?: string }
      | { id: string; action: 'reject'; reason: string }
      | { id: string; action: 'pay'; method: string; reference: string }
    >({
      query: ({ id, action, ...body }) => ({ url: `/admin/donations/applications/${id}/${action}`, method: 'POST', body }),
      invalidatesTags: ['Donations', 'Fund'],
    }),
    fundTransactions: b.query<FundTransaction[], void>({ query: () => '/admin/donations/transactions', providesTags: ['Fund'] }),
    recordIncome: b.mutation<FundTransaction, { purpose?: string; amount: number; method: string; reference?: string; donorName?: string }>({
      query: (body) => ({ url: '/admin/donations/transactions/income', method: 'POST', body }),
      invalidatesTags: ['Fund'],
    }),
    contributionAction: b.mutation<FundTransaction, { id: string; action: 'confirm' | 'cancel' }>({
      query: ({ id, action }) => ({ url: `/admin/donations/transactions/${id}/${action}`, method: 'POST' }),
      invalidatesTags: ['Fund'],
    }),

    // ---- moderation
    modPosts: b.query<ModPost[], string>({
      query: (status) => ({ url: '/admin/community/posts', params: status ? { status } : undefined }),
      providesTags: ['Moderation'],
    }),
    postAction: b.mutation<unknown, { id: string; action: 'approve' | 'reject' | 'remove'; note?: string }>({
      query: ({ id, action, note }) => ({ url: `/admin/community/posts/${id}/${action}`, method: 'POST', body: { note } }),
      invalidatesTags: ['Moderation', 'Posts'],
    }),
    modComments: b.query<ModComment[], string>({
      query: (status) => ({ url: '/admin/community/comments', params: status ? { status } : undefined }),
      providesTags: ['Moderation'],
    }),
    commentAction: b.mutation<unknown, { id: string; action: 'approve' | 'remove' }>({
      query: ({ id, action }) => ({ url: `/admin/community/comments/${id}/${action}`, method: 'POST' }),
      invalidatesTags: ['Moderation', 'Posts'],
    }),
    contentReports: b.query<ContentReportItem[], void>({ query: () => '/admin/community/reports', providesTags: ['Moderation'] }),
    resolveContentReport: b.mutation<unknown, { id: string; action: 'dismiss' | 'remove' }>({
      query: ({ id, action }) => ({ url: `/admin/community/reports/${id}/resolve`, method: 'POST', body: { action } }),
      invalidatesTags: ['Moderation', 'Posts'],
    }),
    bannedWords: b.query<BannedWord[], void>({ query: () => '/admin/community/banned-words', providesTags: ['Words'] }),
    addBannedWord: b.mutation<BannedWord, { word: string; language: string }>({
      query: (body) => ({ url: '/admin/community/banned-words', method: 'POST', body }),
      invalidatesTags: ['Words'],
    }),
    removeBannedWord: b.mutation<unknown, string>({
      query: (id) => ({ url: `/admin/community/banned-words/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Words'],
    }),

    // ---- events
    adminEvents: b.query<PlatformEvent[], string>({
      query: (status) => ({ url: '/admin/events', params: status ? { status } : undefined }),
      providesTags: ['Events'],
    }),
    createEvent: b.mutation<PlatformEvent, EventInput>({
      query: (body) => ({ url: '/admin/events', method: 'POST', body }),
      invalidatesTags: ['Events'],
    }),
    eventAction: b.mutation<PlatformEvent, { id: string; action: 'approve' | 'reject' | 'cancel'; note?: string }>({
      query: ({ id, action, note }) => ({ url: `/admin/events/${id}/${action}`, method: 'POST', body: { note } }),
      invalidatesTags: ['Events'],
    }),
  }),
});

export const {
  useUsersQuery,
  useCreateStaffMutation,
  useCreateFocalPersonMutation,
  useUpdateRolesMutation,
  useSetUserActiveMutation,
  useResetUserPasswordMutation,
  useResetUserTwoFactorMutation,
  useAuditQuery,
  useAllSettingsQuery,
  useSetSettingMutation,
  useStatsQuery,
  useAdminInstitutionsQuery,
  useCreateInstitutionMutation,
  useUpdateInstitutionMutation,
  useVerifyInstitutionMutation,
  useAdminServicesQuery,
  useCreateServiceMutation,
  useUpdateServiceMutation,
  useVerifyServiceMutation,
  useAdminGuidanceQuery,
  useCreateGuidanceMutation,
  useUpdateGuidanceMutation,
  useGuidanceActionMutation,
  useTherapistApplicationsQuery,
  useReviewTherapistMutation,
  useStaffApplicationsQuery,
  useSocialWorkersQuery,
  useDonationActionMutation,
  useFundTransactionsQuery,
  useRecordIncomeMutation,
  useContributionActionMutation,
  useModPostsQuery,
  usePostActionMutation,
  useModCommentsQuery,
  useCommentActionMutation,
  useContentReportsQuery,
  useResolveContentReportMutation,
  useBannedWordsQuery,
  useAddBannedWordMutation,
  useRemoveBannedWordMutation,
  useAdminEventsQuery,
  useCreateEventMutation,
  useEventActionMutation,
} = adminApi;
