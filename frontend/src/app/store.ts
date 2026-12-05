import { combineReducers, configureStore, type UnknownAction } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import { baseApi } from '../api/baseApi';
import sessionReducer from '../features/session/sessionSlice';

const appReducer = combineReducers({
  session: sessionReducer,
  [baseApi.reducerPath]: baseApi.reducer,
});

/** Dispatched by the Quick exit button and idle timeout: wipes ALL state. */
export const WIPE_ALL = 'app/wipeAll';
export const wipeAll = (): UnknownAction => ({ type: WIPE_ALL });

const rootReducer = (state: ReturnType<typeof appReducer> | undefined, action: UnknownAction) =>
  appReducer(action.type === WIPE_ALL ? undefined : state, action);

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefault) => getDefault().concat(baseApi.middleware),
  devTools: import.meta.env.DEV,
});

setupListeners(store.dispatch);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
