import { useSession } from '../app/hooks';
import { AppShell } from './AppShell';
import { PublicLayout } from './Layout';

/** Signed in: the app with a sidebar. Signed out: the public site with a top bar. */
export function SiteLayout() {
  const { user } = useSession();
  return user ? <AppShell /> : <PublicLayout />;
}
