import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { AccountKind, Role } from './enums';

export interface AuthUser {
  id: string;
  username: string;
  roles: Role[];
  kind: AccountKind;
  institutionId: string | null;
  /** true when the session passed two-step login */
  tfa: boolean;
}

export const IS_PUBLIC_KEY = 'isPublic';
/** Route can be called without a token. A token, if sent, is still read. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const ROLES_KEY = 'roles';
/** User needs at least one of these roles. SUPER_ADMIN does NOT bypass this. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

export const AUDIT_KEY = 'audit';
/** Writes an audit-log entry after the handler succeeds. */
export const Audit = (action: string, entityType?: string) => SetMetadata(AUDIT_KEY, { action, entityType });

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser | undefined => {
  const req = ctx.switchToHttp().getRequest();
  return req.user as AuthUser | undefined;
});
