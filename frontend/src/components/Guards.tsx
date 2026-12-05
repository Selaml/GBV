import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { Role } from '../api/types';
import { useSession } from '../app/hooks';
import { Alert } from './kit';

/** Requires a signed-in user. Staff must also finish 2FA / password setup first. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { token } = useSession();
  const location = useLocation();
  if (!token) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}

export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user, mustSetupTwoFactor, mustChangePassword } = useSession();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (mustChangePassword) return <Navigate to="/account/password" replace />;
  if (mustSetupTwoFactor) return <Navigate to="/account/two-factor" replace />;
  if (!roles.some((r) => user.roles.includes(r))) {
    return (
      <div className="container-page py-16">
        <Alert tone="warning" title="You do not have access to this page.">
          Ask a super admin if you think you should.
        </Alert>
      </div>
    );
  }
  return <>{children}</>;
}
