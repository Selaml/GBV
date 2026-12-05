import { ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '../decorators';

/**
 * Global guard. Every route needs a valid token unless marked @Public().
 * On public routes a valid token is still attached to req.user (optional auth).
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    // Live call messages (WebSocket) are not HTTP requests: the call gateway checks
    // the sign-in itself when the connection opens (see SessionGateway.handleConnection).
    if (context.getType() !== 'http') return true;
    return super.canActivate(context);
  }

  handleRequest<TUser>(err: unknown, user: TUser, _info: unknown, context: ExecutionContext): TUser {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return (user || undefined) as TUser;
    if (err || !user) throw new UnauthorizedException('Please sign in.');
    return user;
  }
}
