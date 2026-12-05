import type { CaptchaAnswer } from './authApi';
import { baseApi } from './baseApi';
import type {
  DonationCategory,
  FundSummary,
  MyApplication,
  MyPost,
  Page,
  PlatformEvent,
  PostDetail,
  PostSummary,
} from './types';

export interface PostInput {
  title: string;
  body: string;
  anonymous: boolean;
  language: string;
}

export interface EventInput {
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  location?: string;
  onlineLink?: string;
  organizer: string;
  capacity?: number;
}

/** Stories, events and the support fund (public / survivor side). */
export const communityApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    posts: b.query<Page<PostSummary>, { page?: number; language?: string }>({
      query: (params) => ({ url: '/community/posts', params }),
      providesTags: ['Posts'],
    }),
    post: b.query<PostDetail, string>({ query: (id) => `/community/posts/${id}`, providesTags: ['Posts'] }),
    myPosts: b.query<MyPost[], void>({ query: () => '/community/posts/mine', providesTags: ['Posts'] }),
    createPost: b.mutation<{ id: string; status: string }, PostInput>({
      query: (body) => ({ url: '/community/posts', method: 'POST', body }),
      invalidatesTags: ['Posts'],
    }),
    updatePost: b.mutation<{ id: string; status: string }, { id: string } & PostInput>({
      query: ({ id, ...body }) => ({ url: `/community/posts/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Posts'],
    }),
    deletePost: b.mutation<{ ok: true }, string>({
      query: (id) => ({ url: `/community/posts/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Posts'],
    }),
    addComment: b.mutation<{ id: string; held: boolean }, { postId: string; body: string; anonymous?: boolean; parentId?: string }>({
      query: ({ postId, ...body }) => ({ url: `/community/posts/${postId}/comments`, method: 'POST', body }),
      invalidatesTags: ['Posts'],
    }),
    deleteComment: b.mutation<{ ok: true }, string>({
      query: (id) => ({ url: `/community/comments/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Posts'],
    }),
    reportContent: b.mutation<{ ok: true }, { targetType: 'POST' | 'COMMENT'; targetId: string; reason: string }>({
      query: (body) => ({ url: '/community/reports', method: 'POST', body }),
    }),
    blockAuthor: b.mutation<{ ok: true }, { targetType: 'POST' | 'COMMENT'; targetId: string }>({
      query: (body) => ({ url: '/community/blocks', method: 'POST', body }),
      invalidatesTags: ['Posts'],
    }),
    myBlocks: b.query<{ id: string; createdAt: string }[], void>({ query: () => '/community/blocks', providesTags: ['Posts'] }),
    unblock: b.mutation<{ ok: true }, string>({
      query: (id) => ({ url: `/community/blocks/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Posts'],
    }),

    events: b.query<PlatformEvent[], void>({ query: () => '/events', providesTags: ['Events'] }),
    event: b.query<PlatformEvent, string>({ query: (id) => `/events/${id}`, providesTags: ['Events'] }),
    registerEvent: b.mutation<{ ok: true }, string>({
      query: (id) => ({ url: `/events/${id}/register`, method: 'POST' }),
      invalidatesTags: ['Events'],
    }),
    unregisterEvent: b.mutation<{ ok: true }, string>({
      query: (id) => ({ url: `/events/${id}/register`, method: 'DELETE' }),
      invalidatesTags: ['Events'],
    }),
    submitPartnerEvent: b.mutation<PlatformEvent, EventInput>({
      query: (body) => ({ url: '/events/submit', method: 'POST', body }),
      invalidatesTags: ['Events'],
    }),
    mySubmittedEvents: b.query<PlatformEvent[], void>({ query: () => '/events/submitted/mine', providesTags: ['Events'] }),

    fund: b.query<FundSummary, void>({ query: () => '/donations/fund', providesTags: ['Fund'] }),
    contribute: b.mutation<
      { id: string; status: string; amount: number },
      { purpose?: string; amount: number; method: string; donorName?: string; donorContact?: string; reference?: string } & CaptchaAnswer
    >({
      query: (body) => ({ url: '/donations/fund/contribute', method: 'POST', body }),
    }),
    applySupport: b.mutation<
      MyApplication,
      {
        needs: string[];
        preferredArea?: string;
        category?: DonationCategory;
        amountRequested?: number;
        reason: string;
        payeeDetails?: string;
        region?: string;
        referenceCode?: string;
      }
    >({
      query: (body) => ({ url: '/donations/applications', method: 'POST', body }),
      invalidatesTags: ['Donations'],
    }),
    myApplications: b.query<MyApplication[], void>({ query: () => '/donations/applications/mine', providesTags: ['Donations'] }),
    uploadApplicationDocument: b.mutation<{ ok: true }, { id: string; file: File }>({
      query: ({ id, file }) => {
        const form = new FormData();
        form.append('file', file);
        return { url: `/donations/applications/${id}/documents`, method: 'POST', body: form };
      },
      invalidatesTags: ['Donations'],
    }),
  }),
});

export const {
  usePostsQuery,
  usePostQuery,
  useMyPostsQuery,
  useCreatePostMutation,
  useUpdatePostMutation,
  useDeletePostMutation,
  useAddCommentMutation,
  useDeleteCommentMutation,
  useReportContentMutation,
  useBlockAuthorMutation,
  useMyBlocksQuery,
  useUnblockMutation,
  useEventsQuery,
  useEventQuery,
  useRegisterEventMutation,
  useUnregisterEventMutation,
  useSubmitPartnerEventMutation,
  useMySubmittedEventsQuery,
  useFundQuery,
  useContributeMutation,
  useApplySupportMutation,
  useMyApplicationsQuery,
  useUploadApplicationDocumentMutation,
} = communityApi;
