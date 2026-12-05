import type { CaptchaAnswer } from './authApi';
import { baseApi } from './baseApi';
import type {
  ContactCard,
  Conversation,
  DraftResponse,
  InboxItem,
  InstitutionReportView,
  MeetingProposal,
  OverdueAlert,
  ReportFields,
  ReportMessage,
  ReportStatus,
  ReportSummary,
  ReportView,
  ShareSettings,
  SubmitResponse,
} from './types';

export type MeetingAction = 'accept' | 'decline' | 'cancel';

/**
 * Anonymous drafts only: the reference code travels in a header, never in the URL.
 * Once a report is sent it is reached by signing in (code + PIN, or password).
 */
const codeHeader = (code?: string) => (code ? { 'X-Reference-Code': code } : undefined);

export interface Access {
  id: string;
  code?: string;
}

export interface RecipientChoice {
  institutionId: string;
  share: ShareSettings;
}

export const reportsApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    createReport: b.mutation<DraftResponse, ReportFields>({
      query: (body) => ({ url: '/reports', method: 'POST', body }),
      invalidatesTags: ['Reports'],
    }),
    createAssistedReport: b.mutation<DraftResponse, ReportFields & { consentStatement: string }>({
      query: (body) => ({ url: '/reports/assisted', method: 'POST', body }),
      invalidatesTags: ['Reports'],
    }),
    myReports: b.query<ReportSummary[], void>({ query: () => '/reports/mine', providesTags: ['Reports'] }),
    conversations: b.query<Conversation[], void>({ query: () => '/reports/conversations', providesTags: ['Chat'] }),
    chatMessages: b.query<ReportMessage[], { id: string; recipientId: string }>({
      query: ({ id, recipientId }) => `/reports/${id}/recipients/${recipientId}/messages`,
      providesTags: ['Chat'],
    }),
    sendChatFile: b.mutation<ReportMessage[], { id: string; recipientId: string; file: File; caption?: string }>({
      query: ({ id, recipientId, file, caption }) => {
        const form = new FormData();
        form.append('file', file);
        if (caption) form.append('caption', caption);
        return { url: `/reports/${id}/recipients/${recipientId}/attachments`, method: 'POST', body: form };
      },
      invalidatesTags: ['Chat'],
    }),
    assistedReports: b.query<ReportSummary[], void>({ query: () => '/reports/assisted', providesTags: ['Reports'] }),
    report: b.query<ReportView, Access>({
      query: ({ id, code }) => ({ url: `/reports/${id}`, headers: codeHeader(code) }),
      providesTags: (_r, _e, a) => [{ type: 'Report', id: a.id }],
    }),
    updateReport: b.mutation<ReportView, Access & { fields: ReportFields }>({
      query: ({ id, code, fields }) => ({ url: `/reports/${id}`, method: 'PATCH', body: fields, headers: codeHeader(code) }),
      invalidatesTags: (_r, _e, a) => [{ type: 'Report', id: a.id }, 'Reports'],
    }),
    deleteDraft: b.mutation<{ ok: true }, Access>({
      query: ({ id, code }) => ({ url: `/reports/${id}`, method: 'DELETE', headers: codeHeader(code) }),
      invalidatesTags: ['Reports'],
    }),
    submitReport: b.mutation<
      SubmitResponse,
      Access & { recipients: RecipientChoice[]; consent: boolean; website?: string; pin?: string } & CaptchaAnswer
    >({
      query: ({ id, code, ...body }) => ({ url: `/reports/${id}/submit`, method: 'POST', body, headers: codeHeader(code) }),
      invalidatesTags: (_r, _e, a) => [{ type: 'Report', id: a.id }, 'Reports'],
    }),
    addRecipients: b.mutation<ReportView, Access & { recipients: RecipientChoice[]; consent: boolean }>({
      query: ({ id, code, ...body }) => ({ url: `/reports/${id}/recipients`, method: 'POST', body, headers: codeHeader(code) }),
      invalidatesTags: (_r, _e, a) => [{ type: 'Report', id: a.id }],
    }),
    sendSurvivorMessage: b.mutation<ReportView, { id: string; recipientId: string; body: string }>({
      query: ({ id, recipientId, body }) => ({
        url: `/reports/${id}/recipients/${recipientId}/messages`,
        method: 'POST',
        body: { body },
      }),
      invalidatesTags: (_r, _e, a) => [{ type: 'Report', id: a.id }, 'Chat'],
    }),
    shareContact: b.mutation<ReportView, { id: string; recipientId: string; card: ContactCard }>({
      query: ({ id, recipientId, card }) => ({
        url: `/reports/${id}/recipients/${recipientId}/contact`,
        method: 'PUT',
        body: Object.fromEntries(Object.entries(card).filter(([, v]) => v !== null && v !== '')),
      }),
      invalidatesTags: (_r, _e, a) => [{ type: 'Report', id: a.id }],
    }),
    withdrawContact: b.mutation<ReportView, { id: string; recipientId: string }>({
      query: ({ id, recipientId }) => ({ url: `/reports/${id}/recipients/${recipientId}/contact`, method: 'DELETE' }),
      invalidatesTags: (_r, _e, a) => [{ type: 'Report', id: a.id }],
    }),
    proposeMeeting: b.mutation<ReportView, { id: string; recipientId: string; proposal: MeetingProposal }>({
      query: ({ id, recipientId, proposal }) => ({
        url: `/reports/${id}/recipients/${recipientId}/meetings`,
        method: 'POST',
        body: proposal,
      }),
      invalidatesTags: (_r, _e, a) => [{ type: 'Report', id: a.id }],
    }),
    answerMeeting: b.mutation<ReportView, { id: string; recipientId: string; meetingId: string; action: MeetingAction }>({
      query: ({ id, recipientId, meetingId, action }) => ({
        url: `/reports/${id}/recipients/${recipientId}/meetings/${meetingId}/${action}`,
        method: 'POST',
      }),
      invalidatesTags: (_r, _e, a) => [{ type: 'Report', id: a.id }],
    }),
    uploadEvidence: b.mutation<ReportView, Access & { file: File }>({
      query: ({ id, code, file }) => {
        const form = new FormData();
        form.append('file', file);
        return { url: `/reports/${id}/evidence`, method: 'POST', body: form, headers: codeHeader(code) };
      },
      invalidatesTags: (_r, _e, a) => [{ type: 'Report', id: a.id }],
    }),
    removeEvidence: b.mutation<ReportView, Access & { evidenceId: string }>({
      query: ({ id, code, evidenceId }) => ({
        url: `/reports/${id}/evidence/${evidenceId}`,
        method: 'DELETE',
        headers: codeHeader(code),
      }),
      invalidatesTags: (_r, _e, a) => [{ type: 'Report', id: a.id }],
    }),

    // ---- focal person inbox
    inbox: b.query<InboxItem[], ReportStatus | ''>({
      query: (status) => ({ url: '/institution/reports', params: status ? { status } : undefined }),
      providesTags: ['Inbox'],
    }),
    openInboxReport: b.query<InstitutionReportView, string>({
      query: (id) => `/institution/reports/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Inbox', id }],
    }),
    updateInboxStatus: b.mutation<InstitutionReportView, { id: string; status: ReportStatus; note?: string }>({
      query: ({ id, ...body }) => ({ url: `/institution/reports/${id}/status`, method: 'POST', body }),
      invalidatesTags: ['Inbox'],
    }),
    sendInstitutionMessage: b.mutation<InstitutionReportView, { id: string; body: string }>({
      query: ({ id, body }) => ({ url: `/institution/reports/${id}/messages`, method: 'POST', body: { body } }),
      invalidatesTags: ['Chat'],
    }),
    inboxMessages: b.query<ReportMessage[], string>({
      query: (id) => `/institution/reports/${id}/messages`,
      providesTags: ['Chat'],
    }),
    sendInboxFile: b.mutation<ReportMessage[], { id: string; file: File; caption?: string }>({
      query: ({ id, file, caption }) => {
        const form = new FormData();
        form.append('file', file);
        if (caption) form.append('caption', caption);
        return { url: `/institution/reports/${id}/attachments`, method: 'POST', body: form };
      },
      invalidatesTags: ['Chat'],
    }),
    /** A mutation, not a cached query: every view is a deliberate, audit-logged action. */
    readInboxContact: b.mutation<ContactCard & { sharedAt: string }, string>({
      query: (id) => ({ url: `/institution/reports/${id}/contact` }),
    }),
    proposeInboxMeeting: b.mutation<InstitutionReportView, { id: string; proposal: MeetingProposal }>({
      query: ({ id, proposal }) => ({ url: `/institution/reports/${id}/meetings`, method: 'POST', body: proposal }),
      invalidatesTags: (_r, _e, a) => [{ type: 'Inbox', id: a.id }],
    }),
    answerInboxMeeting: b.mutation<InstitutionReportView, { id: string; meetingId: string; action: MeetingAction }>({
      query: ({ id, meetingId, action }) => ({ url: `/institution/reports/${id}/meetings/${meetingId}/${action}`, method: 'POST' }),
      invalidatesTags: (_r, _e, a) => [{ type: 'Inbox', id: a.id }],
    }),

    // ---- late-response alerts
    reportAlerts: b.query<OverdueAlert[], void>({ query: () => '/admin/report-alerts', providesTags: ['Alerts'] }),
    followUpAlert: b.mutation<{ ok: true }, { id: string; note: string }>({
      query: ({ id, note }) => ({ url: `/admin/report-alerts/${id}/follow-up`, method: 'POST', body: { note } }),
      invalidatesTags: ['Alerts'],
    }),
  }),
});

export const {
  useCreateReportMutation,
  useCreateAssistedReportMutation,
  useMyReportsQuery,
  useConversationsQuery,
  useChatMessagesQuery,
  useSendChatFileMutation,
  useAssistedReportsQuery,
  useReportQuery,
  useUpdateReportMutation,
  useDeleteDraftMutation,
  useSubmitReportMutation,
  useAddRecipientsMutation,
  useSendSurvivorMessageMutation,
  useShareContactMutation,
  useWithdrawContactMutation,
  useProposeMeetingMutation,
  useAnswerMeetingMutation,
  useUploadEvidenceMutation,
  useRemoveEvidenceMutation,
  useInboxQuery,
  useOpenInboxReportQuery,
  useUpdateInboxStatusMutation,
  useSendInstitutionMessageMutation,
  useInboxMessagesQuery,
  useSendInboxFileMutation,
  useReadInboxContactMutation,
  useProposeInboxMeetingMutation,
  useAnswerInboxMeetingMutation,
  useReportAlertsQuery,
  useFollowUpAlertMutation,
} = reportsApi;
