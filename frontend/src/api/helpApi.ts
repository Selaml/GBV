import type { CaptchaAnswer } from './authApi';
import { baseApi } from './baseApi';

export const HELP_CATEGORIES = ['THERAPY', 'MEDICAL', 'SHELTER', 'LEGAL', 'OTHER'] as const;
export type HelpCategory = (typeof HELP_CATEGORIES)[number];
export const ORG_TYPES = ['THERAPIST', 'HOSPITAL', 'CLINIC', 'SHELTER', 'LAWYER', 'NGO', 'COMPANY', 'OTHER'] as const;
export type OrgType = (typeof ORG_TYPES)[number];
export const HELP_NEEDS = ['THERAPY', 'MEDICAL', 'SHELTER', 'LEGAL', 'MONEY'] as const;
export type HelpNeed = (typeof HELP_NEEDS)[number];
export const FUND_PURPOSES = ['GENERAL', 'THERAPY', 'MEDICAL', 'SHELTER', 'LEGAL', 'TRANSPORT', 'FOOD'] as const;
export type FundPurpose = (typeof FUND_PURPOSES)[number];
export type OfferStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAUSED' | 'ENDED';

export interface OfferInput {
  orgName: string;
  orgType: OrgType;
  category: HelpCategory;
  title: string;
  description?: string;
  quantity: number;
  period: 'MONTH' | 'TOTAL';
  validUntil?: string;
  region?: string;
  city?: string;
  address?: string;
  contactName: string;
  contactPhone: string;
  contactEmail?: string;
  privacyAgreed: boolean;
  website?: string;
}

export interface StaffOffer extends Omit<OfferInput, 'privacyAgreed' | 'website'> {
  id: string;
  status: OfferStatus;
  expired: boolean;
  hasLink: boolean;
  reviewNote: string | null;
  remaining: number;
  issued: number;
  used: number;
  createdAt: string;
}

export interface MyVoucher {
  id: string;
  code: string;
  status: 'ISSUED' | 'USED';
  usedAt: string | null;
  createdAt: string;
  offer: {
    title: string;
    orgName: string;
    category: HelpCategory;
    description: string | null;
    city: string | null;
    address: string | null;
    validUntil: string | null;
  };
}

export interface MyHelp {
  therapy: { sessionsLeft: number; groupAccess: boolean };
  vouchers: MyVoucher[];
}

export interface ApplicationHelp {
  therapyGrants: { id: string; sessionsGranted: number; sessionsUsed: number; groupAccess: boolean; note: string | null; createdAt: string }[];
  vouchers: {
    id: string;
    status: 'ISSUED' | 'USED' | 'CANCELLED';
    usedAt: string | null;
    createdAt: string;
    offer: { id: string; title: string; orgName: string; category: HelpCategory; city: string | null };
  }[];
}

export interface ProviderView {
  orgName: string;
  title: string;
  category: HelpCategory;
  quantity: number;
  period: 'MONTH' | 'TOTAL';
  validUntil: string | null;
  status: OfferStatus;
  remaining: number;
  used: number;
  vouchers: { nickname: string; codeEnd: string; status: 'ISSUED' | 'USED'; issuedAt: string; usedAt: string | null }[];
}

export interface Impact {
  month: string;
  freeTherapySessions: { donatedTime: number; therapyFund: number };
  vouchers: { category: HelpCategory; issued: number; used: number }[];
  moneyByPurpose: { purpose: FundPurpose; total: number }[];
  activeOffers: number;
  therapyFundBalance: number;
}

export const helpApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    impact: b.query<Impact, void>({ query: () => '/donations/impact', providesTags: ['Fund'] }),
    myHelp: b.query<MyHelp, void>({ query: () => '/help/mine', providesTags: ['Donations'] }),
    offerHelp: b.mutation<{ id: string; status: OfferStatus }, OfferInput & CaptchaAnswer>({
      query: (body) => ({ url: '/offers', method: 'POST', body }),
    }),

    // ---- organisation's private link (no account)
    providerView: b.query<ProviderView, string>({ query: (token) => `/provider/${token}`, providesTags: ['Fund'] }),
    providerRedeem: b.mutation<{ nickname: string; title: string; usedAt: string }, { token: string; code: string }>({
      query: ({ token, code }) => ({ url: `/provider/${token}/redeem`, method: 'POST', body: { code } }),
      invalidatesTags: ['Fund'],
    }),
    providerActive: b.mutation<{ status: OfferStatus }, { token: string; active: boolean }>({
      query: ({ token, active }) => ({ url: `/provider/${token}/active`, method: 'POST', body: { active } }),
      invalidatesTags: ['Fund'],
    }),

    // ---- staff
    staffOffers: b.query<StaffOffer[], OfferStatus | ''>({
      query: (status) => ({ url: '/admin/offers', params: status ? { status } : undefined }),
      providesTags: ['Fund'],
    }),
    availableOffers: b.query<StaffOffer[], HelpCategory | ''>({
      query: (category) => ({ url: '/admin/offers/available', params: category ? { category } : undefined }),
      providesTags: ['Fund'],
    }),
    approveOffer: b.mutation<{ offer: StaffOffer; token: string }, { id: string; note?: string }>({
      query: ({ id, note }) => ({ url: `/admin/offers/${id}/approve`, method: 'POST', body: { note } }),
      invalidatesTags: ['Fund'],
    }),
    rejectOffer: b.mutation<StaffOffer, { id: string; note: string }>({
      query: ({ id, note }) => ({ url: `/admin/offers/${id}/reject`, method: 'POST', body: { note } }),
      invalidatesTags: ['Fund'],
    }),
    offerAction: b.mutation<StaffOffer, { id: string; action: 'pause' | 'resume' | 'end' }>({
      query: ({ id, action }) => ({ url: `/admin/offers/${id}/${action}`, method: 'POST' }),
      invalidatesTags: ['Fund'],
    }),
    newOfferLink: b.mutation<{ token: string }, string>({
      query: (id) => ({ url: `/admin/offers/${id}/new-link`, method: 'POST' }),
    }),
    applicationHelp: b.query<ApplicationHelp, string>({
      query: (id) => `/admin/donations/applications/${id}/help`,
      providesTags: ['Donations'],
    }),
    grantTherapy: b.mutation<ApplicationHelp, { id: string; sessions: number; groupAccess: boolean; note?: string }>({
      query: ({ id, ...body }) => ({ url: `/admin/donations/applications/${id}/therapy`, method: 'POST', body }),
      invalidatesTags: ['Donations'],
    }),
    issueVoucher: b.mutation<ApplicationHelp, { id: string; offerId: string }>({
      query: ({ id, offerId }) => ({ url: `/admin/donations/applications/${id}/vouchers`, method: 'POST', body: { offerId } }),
      invalidatesTags: ['Donations', 'Fund'],
    }),
    voucherAction: b.mutation<{ ok: true }, { id: string; action: 'redeem' | 'cancel' }>({
      query: ({ id, action }) => ({ url: `/admin/vouchers/${id}/${action}`, method: 'POST' }),
      invalidatesTags: ['Donations', 'Fund'],
    }),
  }),
});

export const {
  useImpactQuery,
  useMyHelpQuery,
  useOfferHelpMutation,
  useProviderViewQuery,
  useProviderRedeemMutation,
  useProviderActiveMutation,
  useStaffOffersQuery,
  useAvailableOffersQuery,
  useApproveOfferMutation,
  useRejectOfferMutation,
  useOfferActionMutation,
  useNewOfferLinkMutation,
  useApplicationHelpQuery,
  useGrantTherapyMutation,
  useIssueVoucherMutation,
  useVoucherActionMutation,
} = helpApi;
