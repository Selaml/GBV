import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Lang, PublicUser } from '../../api/types';

/**
 * Everything sensitive lives in memory only — never in localStorage or cookies.
 * Closing or refreshing the tab signs the person out and forgets their codes.
 * That is deliberate: a shared or seized device keeps no trace.
 */
export interface SessionState {
  token: string | null;
  user: PublicUser | null;
  tfa: boolean;
  mustSetupTwoFactor: boolean;
  mustChangePassword: boolean;
  /** Reference codes for anonymous drafts started in this tab, by report id. */
  reportCodes: Record<string, string>;
  language: Lang;
  /** Colour theme. Kept in memory only, like everything else: 'system' follows the device. */
  theme: 'system' | 'light' | 'dark';
}

const initialState: SessionState = {
  token: null,
  user: null,
  tfa: false,
  mustSetupTwoFactor: false,
  mustChangePassword: false,
  reportCodes: {},
  language: 'en',
  theme: 'system',
};

const sessionSlice = createSlice({
  name: 'session',
  initialState,
  reducers: {
    signedIn(
      state,
      action: PayloadAction<{
        accessToken: string;
        user: PublicUser;
        tfa: boolean;
        mustSetupTwoFactor: boolean;
        mustChangePassword: boolean;
      }>,
    ) {
      state.token = action.payload.accessToken;
      state.user = action.payload.user;
      state.tfa = action.payload.tfa;
      state.mustSetupTwoFactor = action.payload.mustSetupTwoFactor;
      state.mustChangePassword = action.payload.mustChangePassword;
      const lang = action.payload.user.language as Lang;
      if (['en', 'am', 'om', 'ti'].includes(lang)) state.language = lang;
    },
    passwordChanged(state) {
      state.mustChangePassword = false;
    },
    signedOut(state) {
      state.token = null;
      state.user = null;
      state.tfa = false;
      state.mustSetupTwoFactor = false;
      state.mustChangePassword = false;
    },
    rememberReportCode(state, action: PayloadAction<{ id: string; code: string }>) {
      state.reportCodes[action.payload.id] = action.payload.code;
    },
    setLanguage(state, action: PayloadAction<Lang>) {
      state.language = action.payload;
    },
    setTheme(state, action: PayloadAction<SessionState['theme']>) {
      state.theme = action.payload;
    },
  },
});

export const {
  signedIn,
  signedOut,
  passwordChanged,
  rememberReportCode,
  setLanguage,
  setTheme,
} = sessionSlice.actions;
export default sessionSlice.reducer;
