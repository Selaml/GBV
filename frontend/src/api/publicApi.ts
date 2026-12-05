import { baseApi } from './baseApi';
import type {
  Captcha,
  ChatResponse,
  ChatTurn,
  Institution,
  InstitutionProfile,
  InstitutionType,
  Lang,
  Page,
  PublicGuidance,
  PublicSettings,
  SupportService,
  SupportServiceType,
  ViolenceType,
} from './types';

export interface InstitutionQuery {
  search?: string;
  type?: InstitutionType | '';
  region?: string;
  city?: string;
  violenceType?: ViolenceType | '';
  acceptsReports?: boolean;
  page?: number;
  limit?: number;
}

export interface ServiceQuery {
  type?: SupportServiceType | '';
  region?: string;
  city?: string;
  search?: string;
  postRapeCare?: boolean;
  page?: number;
  limit?: number;
}

/** Drops empty values so they are not sent as query parameters. */
export function clean<T extends object>(q: T): Partial<T> {
  return Object.fromEntries(Object.entries(q).filter(([, v]) => v !== '' && v !== undefined && v !== null && v !== false)) as Partial<T>;
}

export const publicApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    publicSettings: b.query<PublicSettings, void>({ query: () => '/settings/public', providesTags: ['Settings'] }),
    captcha: b.query<Captcha, void>({ query: () => '/captcha', keepUnusedDataFor: 0 }),
    guidanceList: b.query<PublicGuidance[], Lang>({
      query: (language) => ({ url: '/guidance', params: { language } }),
      providesTags: ['Guidance'],
    }),
    guidance: b.query<PublicGuidance, { category: ViolenceType; language: Lang }>({
      query: ({ category, language }) => ({ url: `/guidance/${category}`, params: { language } }),
      providesTags: ['Guidance'],
    }),
    institutions: b.query<Page<Institution>, InstitutionQuery>({
      query: (q) => ({ url: '/institutions', params: clean(q) }),
      providesTags: ['Institutions'],
    }),
    institution: b.query<InstitutionProfile, string>({
      query: (id) => `/institutions/${id}`,
      providesTags: ['Institutions'],
    }),
    suggestInstitutions: b.query<Institution[], { violenceType: ViolenceType; region?: string; city?: string }>({
      query: (q) => ({ url: '/institutions/suggest', params: clean(q) }),
      providesTags: ['Institutions'],
    }),
    supportServices: b.query<Page<SupportService>, ServiceQuery>({
      query: (q) => ({ url: '/support-services', params: clean(q) }),
      providesTags: ['Services'],
    }),
    chat: b.mutation<ChatResponse, { messages: ChatTurn[]; language: Lang; region?: string; city?: string }>({
      query: (body) => ({ url: '/chat', method: 'POST', body }),
    }),
  }),
});

export const {
  usePublicSettingsQuery,
  useCaptchaQuery,
  useGuidanceListQuery,
  useGuidanceQuery,
  useInstitutionsQuery,
  useInstitutionQuery,
  useSuggestInstitutionsQuery,
  useSupportServicesQuery,
  useChatMutation,
} = publicApi;
