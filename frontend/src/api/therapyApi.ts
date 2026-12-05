import { baseApi } from './baseApi';
import type {
  Booking,
  GroupJoinInfo,
  GroupSessionInfo,
  JoinInfo,
  MyGroup,
  SessionMode,
  SessionType,
  Slot,
  SupportGroup,
  Therapist,
  TherapistDetail,
  TherapistGroup,
  TherapistProfile,
} from './types';
import { clean } from './publicApi';

export interface TherapistQuery {
  specialty?: string;
  language?: string;
  gender?: string;
  mode?: SessionMode | '';
  maxPrice?: number;
  freeOnly?: boolean;
}

export interface TherapistApplication {
  displayName: string;
  bio: string;
  specialties: string[];
  languages: string[];
  gender: string;
  pricePerSession: number;
  offersFreeSessions: boolean;
  donatedSessionsPerMonth?: number;
  modes: SessionMode[];
  sessionTypes: SessionType[];
  region?: string;
  city?: string;
  practiceAddress?: string;
  licenseNumber: string;
}

export interface GroupInput {
  name: string;
  description: string;
  language: string;
  mode: SessionMode;
  schedule: string;
  meetingDetails?: string;
  capacity: number;
  pricePerSession?: number;
}

export const therapyApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    therapists: b.query<Therapist[], TherapistQuery>({
      query: (q) => ({ url: '/therapists', params: clean(q) }),
      providesTags: ['Therapists'],
    }),
    therapist: b.query<TherapistDetail, string>({
      query: (id) => `/therapists/${id}`,
      providesTags: ['Therapists', 'Slots'],
    }),
    /** Needs an account: a full account or a reference account (code + PIN). */
    createBooking: b.mutation<
      { booking: Booking },
      {
        slotId: string;
        nickname: string;
        sessionType?: SessionType;
        note?: string;
        safeContact?: string;
        gbvConfirmed: boolean;
        useFreeSession?: boolean;
      }
    >({
      query: (body) => ({ url: '/bookings', method: 'POST', body }),
      invalidatesTags: ['Bookings', 'Slots'],
    }),
    myBookings: b.query<Booking[], void>({ query: () => '/bookings/mine', providesTags: ['Bookings'] }),
    booking: b.query<Booking, string>({
      query: (id) => `/bookings/${id}`,
      providesTags: ['Bookings'],
    }),
    cancelBooking: b.mutation<Booking, { id: string; reason?: string }>({
      query: ({ id, reason }) => ({ url: `/bookings/${id}/cancel`, method: 'POST', body: { reason } }),
      invalidatesTags: ['Bookings', 'Slots'],
    }),
    rescheduleBooking: b.mutation<Booking, { id: string; slotId: string }>({
      query: ({ id, slotId }) => ({ url: `/bookings/${id}/reschedule`, method: 'POST', body: { slotId } }),
      invalidatesTags: ['Bookings', 'Slots'],
    }),
    joinBooking: b.mutation<JoinInfo, { id: string; asTherapist?: boolean }>({
      query: ({ id, asTherapist }) => (asTherapist ? `/therapists/me/bookings/${id}/join` : `/bookings/${id}/join`),
    }),

    groups: b.query<SupportGroup[], void>({ query: () => '/groups', providesTags: ['Groups'] }),
    myGroups: b.query<MyGroup[], void>({ query: () => '/groups/mine', providesTags: ['Groups'] }),
    joinGroupSession: b.query<GroupJoinInfo, string>({ query: (sessionId) => `/groups/sessions/${sessionId}/join` }),
    scheduleGroupSession: b.mutation<GroupSessionInfo, { groupId: string; startsAt: string; durationMinutes: number }>({
      query: ({ groupId, ...body }) => ({ url: `/therapists/me/groups/${groupId}/sessions`, method: 'POST', body }),
      invalidatesTags: ['Groups'],
    }),
    cancelGroupSession: b.mutation<{ ok: true }, { groupId: string; sessionId: string }>({
      query: ({ groupId, sessionId }) => ({ url: `/therapists/me/groups/${groupId}/sessions/${sessionId}/cancel`, method: 'POST' }),
      invalidatesTags: ['Groups'],
    }),
    joinGroup: b.mutation<{ ok: true }, { id: string; message?: string }>({
      query: ({ id, message }) => ({ url: `/groups/${id}/join`, method: 'POST', body: { message } }),
      invalidatesTags: ['Groups'],
    }),
    leaveGroup: b.mutation<{ ok: true }, string>({
      query: (id) => ({ url: `/groups/${id}/leave`, method: 'POST' }),
      invalidatesTags: ['Groups'],
    }),

    // ---- therapist's own area
    applyTherapist: b.mutation<TherapistProfile, TherapistApplication>({
      query: (body) => ({ url: '/therapists/apply', method: 'POST', body }),
      invalidatesTags: ['TherapistMe'],
    }),
    myTherapistProfile: b.query<TherapistProfile, void>({ query: () => '/therapists/me/profile', providesTags: ['TherapistMe'] }),
    updateTherapistProfile: b.mutation<TherapistProfile, Partial<TherapistApplication>>({
      query: (body) => ({ url: '/therapists/me/profile', method: 'PATCH', body }),
      invalidatesTags: ['TherapistMe'],
    }),
    uploadTherapistDocument: b.mutation<TherapistProfile, { kind: 'license' | 'id'; file: File }>({
      query: ({ kind, file }) => {
        const form = new FormData();
        form.append('file', file);
        return { url: `/therapists/me/documents/${kind}`, method: 'POST', body: form };
      },
      invalidatesTags: ['TherapistMe'],
    }),
    mySlots: b.query<Slot[], void>({ query: () => '/therapists/me/slots', providesTags: ['Slots'] }),
    addSlots: b.mutation<Slot[], { slots: { startsAt: string; endsAt: string; mode: SessionMode }[] }>({
      query: (body) => ({ url: '/therapists/me/slots', method: 'POST', body }),
      invalidatesTags: ['Slots'],
    }),
    removeSlot: b.mutation<{ ok: true }, string>({
      query: (id) => ({ url: `/therapists/me/slots/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Slots'],
    }),
    therapistBookings: b.query<Booking[], void>({ query: () => '/therapists/me/bookings', providesTags: ['Bookings'] }),
    completeBooking: b.mutation<Booking, string>({
      query: (id) => ({ url: `/therapists/me/bookings/${id}/complete`, method: 'POST' }),
      invalidatesTags: ['Bookings'],
    }),
    therapistCancelBooking: b.mutation<Booking, { id: string; reason?: string }>({
      query: ({ id, reason }) => ({ url: `/therapists/me/bookings/${id}/cancel`, method: 'POST', body: { reason } }),
      invalidatesTags: ['Bookings', 'Slots'],
    }),
    therapistGroups: b.query<TherapistGroup[], void>({ query: () => '/therapists/me/groups', providesTags: ['Groups'] }),
    createGroup: b.mutation<TherapistGroup, GroupInput>({
      query: (body) => ({ url: '/therapists/me/groups', method: 'POST', body }),
      invalidatesTags: ['Groups'],
    }),
    updateGroup: b.mutation<TherapistGroup, { id: string } & Partial<GroupInput> & { isActive?: boolean }>({
      query: ({ id, ...body }) => ({ url: `/therapists/me/groups/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Groups'],
    }),
    decideMembership: b.mutation<{ ok: true }, { groupId: string; membershipId: string; action: 'approve' | 'reject' | 'remove' }>({
      query: ({ groupId, membershipId, action }) => ({
        url: `/therapists/me/groups/${groupId}/members/${membershipId}/${action}`,
        method: 'POST',
      }),
      invalidatesTags: ['Groups'],
    }),
  }),
});

export const {
  useTherapistsQuery,
  useTherapistQuery,
  useCreateBookingMutation,
  useMyBookingsQuery,
  useBookingQuery,
  useCancelBookingMutation,
  useRescheduleBookingMutation,
  useJoinBookingMutation,
  useGroupsQuery,
  useMyGroupsQuery,
  useJoinGroupSessionQuery,
  useScheduleGroupSessionMutation,
  useCancelGroupSessionMutation,
  useJoinGroupMutation,
  useLeaveGroupMutation,
  useApplyTherapistMutation,
  useMyTherapistProfileQuery,
  useUpdateTherapistProfileMutation,
  useUploadTherapistDocumentMutation,
  useMySlotsQuery,
  useAddSlotsMutation,
  useRemoveSlotMutation,
  useTherapistBookingsQuery,
  useCompleteBookingMutation,
  useTherapistCancelBookingMutation,
  useTherapistGroupsQuery,
  useCreateGroupMutation,
  useUpdateGroupMutation,
  useDecideMembershipMutation,
} = therapyApi;
