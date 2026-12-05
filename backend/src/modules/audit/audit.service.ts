import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUser } from '../../common/decorators';
import { Page, pageArgs, PageQueryDto } from '../../common/pagination';
import { AuditLog } from './audit-log.entity';

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(@InjectRepository(AuditLog) private readonly repo: Repository<AuditLog>) {}

  async log(
    actor: Pick<AuthUser, 'id' | 'username'> | null | undefined,
    action: string,
    entityType?: string | null,
    entityId?: string | null,
    meta?: Record<string, unknown> | null,
  ): Promise<void> {
    try {
      await this.repo.save(
        this.repo.create({
          actorId: actor?.id ?? null,
          actorUsername: actor?.username ?? null,
          action,
          entityType: entityType ?? null,
          entityId: entityId ?? null,
          meta: meta ?? null,
        }),
      );
    } catch (e) {
      // Audit failures must never break the user's action, but must be visible to operators.
      this.logger.error(`Failed to write audit log for ${action}: ${(e as Error).message}`);
    }
  }

  async list(q: PageQueryDto & { action?: string; actorId?: string }): Promise<Page<AuditLog>> {
    const { skip, take, page, limit } = pageArgs(q);
    const qb = this.repo.createQueryBuilder('a').orderBy('a.createdAt', 'DESC').skip(skip).take(take);
    if (q.action) qb.andWhere('a.action ILIKE :action', { action: `%${q.action}%` });
    if (q.actorId) qb.andWhere('a.actorId = :actorId', { actorId: q.actorId });
    const [items, total] = await qb.getManyAndCount();
    return { items, total, page, limit };
  }
}
