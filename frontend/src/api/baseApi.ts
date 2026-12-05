import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import { signedOut } from '../features/session/sessionSlice';

export const API_URL = import.meta.env.VITE_API_URL ?? '/api';

interface RootLike {
  session: { token: string | null };
}

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_URL,
  // Never let the browser cache API answers (they may hold sensitive data).
  cache: 'no-store',
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as RootLike).session.token;
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return headers;
  },
});

/** Signs out locally when the server says the session is no longer valid. */
const baseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (args, api, extra) => {
  const result = await rawBaseQuery(args, api, extra);
  if (result.error?.status === 401 && (api.getState() as RootLike).session.token) {
    api.dispatch(signedOut());
  }
  return result;
};

export const TAGS = [
  'Me',
  'Reports',
  'Report',
  'Chat',
  'Inbox',
  'Alerts',
  'Institutions',
  'Services',
  'Guidance',
  'Therapists',
  'TherapistMe',
  'Slots',
  'Bookings',
  'Groups',
  'Donations',
  'Fund',
  'Posts',
  'Moderation',
  'Events',
  'Notifications',
  'Users',
  'Settings',
  'Words',
] as const;

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery,
  tagTypes: TAGS,
  // Refetch when the tab regains focus so status updates appear without a reload.
  refetchOnFocus: true,
  endpoints: () => ({}),
});

/** Readable message from any API error. */
export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!error || typeof error !== 'object') return fallback;
  const e = error as { status?: unknown; data?: unknown; error?: string };
  if (e.status === 'FETCH_ERROR') return 'We could not reach the server. Check your connection and try again.';
  if (e.status === 429) return 'Too many attempts. Please wait a little and try again.';
  const data = e.data as { message?: string | string[] } | undefined;
  if (data?.message) return Array.isArray(data.message) ? data.message[0] : data.message;
  return fallback;
}

/** Downloads a protected file with the right headers and saves it. */
export async function downloadFile(path: string, headers: Record<string, string>, fileName: string) {
  const res = await fetch(`${API_URL}${path}`, { headers, cache: 'no-store' });
  if (!res.ok) throw new Error('Download failed');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
