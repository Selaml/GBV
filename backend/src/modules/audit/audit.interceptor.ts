import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, tap } from 'rxjs';
import { AUDIT_KEY, AuthUser } from '../../common/decorators';
import { AuditService } from './audit.service';

/** Writes an audit entry for every handler marked with @Audit(), after it succeeds. */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly audit: AuditService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const meta = this.reflector.get<{ action: string; entityType?: string }>(AUDIT_KEY, context.getHandler());
    if (!meta) return next.handle();
    const req = context.switchToHttp().getRequest();
    const user = req.user as AuthUser | undefined;
    return next.handle().pipe(
      tap((result: unknown) => {
        const resultId =
          result && typeof result === 'object' && 'id' in result ? String((result as { id: unknown }).id) : undefined;
        void this.audit.log(user, meta.action, meta.entityType, req.params?.id ?? resultId ?? null, {
          method: req.method,
          path: req.route?.path ?? null,
        });
      }),
    );
  }
}
