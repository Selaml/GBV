import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { AuthUser, ROLES_KEY } from '../decorators';
import { Role, TWO_FACTOR_ROLES } from '../enums';

/**
 * Checks @Roles(). Staff and therapist routes also require that the session
 * passed two-step login (when REQUIRE_STAFF_2FA is on).
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly config: ConfigService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [context.getHandler(), context.getClass()]);
    if (!required || required.length === 0) return true;
    const user = context.switchToHttp().getRequest().user as AuthUser | undefined;
    if (!user) throw new ForbiddenException('Please sign in.');
    const allowed = required.some((r) => user.roles.includes(r));
    if (!allowed) throw new ForbiddenException('You do not have permission for this action.');
    const needs2fa = required.some((r) => TWO_FACTOR_ROLES.includes(r));
    if (needs2fa && this.config.get<boolean>('requireStaff2fa') && !user.tfa) {
      throw new ForbiddenException({ message: 'Two-step login is required.', code: 'TWO_FACTOR_REQUIRED' });
    }
    return true;
  }
}
