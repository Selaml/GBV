import { useDispatch, useSelector } from 'react-redux';
import type { Role } from '../api/types';
import type { AppDispatch, RootState } from './store';

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();

export function useSession() {
  return useAppSelector((s) => s.session);
}

export function useHasRole(...roles: Role[]) {
  const user = useAppSelector((s) => s.session.user);
  return !!user && roles.some((r) => user.roles.includes(r));
}
