import { baseApi } from './baseApi';
import type { AppNotification, LoginResponse, Me, SessionResponse } from './types';

export interface CaptchaAnswer {
  captchaToken?: string;
  captchaAnswer?: string;
}

export const authApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    register: b.mutation<
      SessionResponse,
      { username: string; password: string; email?: string; phone?: string; language?: string } & CaptchaAnswer
    >({
      query: (body) => ({ url: '/auth/register', method: 'POST', body }),
    }),
    login: b.mutation<LoginResponse, { username: string; password: string }>({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
    }),
    /** Reference account: the report reference code + PIN. */
    loginReference: b.mutation<SessionResponse, { referenceCode: string; pin: string }>({
      query: (body) => ({ url: '/auth/login/reference', method: 'POST', body }),
    }),
    /** First-time PIN for a sent report that has no account yet. */
    claimReference: b.mutation<SessionResponse, { referenceCode: string; pin: string }>({
      query: (body) => ({ url: '/reports/claim', method: 'POST', body }),
    }),
    upgradeAccount: b.mutation<SessionResponse, { pin: string; username: string; password: string }>({
      query: (body) => ({ url: '/auth/upgrade', method: 'POST', body }),
      invalidatesTags: ['Me'],
    }),
    changePin: b.mutation<{ ok: true }, { currentPin: string; newPin: string }>({
      query: (body) => ({ url: '/auth/pin', method: 'POST', body }),
    }),
    loginTwoFactor: b.mutation<SessionResponse, { challengeToken: string; code: string }>({
      query: (body) => ({ url: '/auth/login/2fa', method: 'POST', body }),
    }),
    me: b.query<Me, void>({ query: () => '/auth/me', providesTags: ['Me'] }),
    updateProfile: b.mutation<Me, { language?: string; email?: string; phone?: string }>({
      query: (body) => ({ url: '/auth/me', method: 'PATCH', body }),
      invalidatesTags: ['Me'],
    }),
    changePassword: b.mutation<{ ok: true }, { currentPassword: string; newPassword: string }>({
      query: (body) => ({ url: '/auth/password', method: 'POST', body }),
    }),
    setupTwoFactor: b.mutation<{ secret: string; otpauthUrl: string }, void>({
      query: () => ({ url: '/auth/2fa/setup', method: 'POST' }),
    }),
    enableTwoFactor: b.mutation<SessionResponse, { code: string }>({
      query: (body) => ({ url: '/auth/2fa/enable', method: 'POST', body }),
      invalidatesTags: ['Me'],
    }),
    exportData: b.mutation<unknown, void>({ query: () => ({ url: '/privacy/export' }) }),
    deleteAccount: b.mutation<{ ok: true }, { password: string }>({
      query: (body) => ({ url: '/privacy/delete-account', method: 'POST', body }),
    }),
    notifications: b.query<{ items: AppNotification[]; unread: number }, void>({
      query: () => '/notifications',
      providesTags: ['Notifications'],
    }),
    markNotificationsRead: b.mutation<{ ok: true }, { ids?: string[] }>({
      query: (body) => ({ url: '/notifications/read', method: 'POST', body }),
      invalidatesTags: ['Notifications'],
    }),
  }),
});

export const {
  useRegisterMutation,
  useLoginMutation,
  useLoginTwoFactorMutation,
  useLoginReferenceMutation,
  useClaimReferenceMutation,
  useUpgradeAccountMutation,
  useChangePinMutation,
  useMeQuery,
  useUpdateProfileMutation,
  useChangePasswordMutation,
  useSetupTwoFactorMutation,
  useEnableTwoFactorMutation,
  useExportDataMutation,
  useDeleteAccountMutation,
  useNotificationsQuery,
  useMarkNotificationsReadMutation,
} = authApi;
