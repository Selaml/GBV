import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUser } from '../../common/decorators';
import { Role } from '../../common/enums';
import { NotificationsService } from '../notifications/notifications.service';
import { UsersService } from '../users/users.service';
import { ReportRecipient } from './entities/report-recipient.entity';

/**
 * Late-response alerts: a report that an institution has not opened within its
 * agreed response time. Institution managers see the alert, never the content.
 */
@Injectable()
export class ReportAlertsService {
  private readonly logger = new Logger(ReportAlertsService.name);

  constructor(
    @InjectRepository(ReportRecipient) private readonly recipients: Repository<ReportRecipient>,
    private readonly users: UsersService,
    private readonly notifications: NotificationsService,
  ) {}

  private overdueQuery() {
    return this.recipients
      .createQueryBuilder('r')
      .innerJoinAndSelect('r.institution', 'i')
      .where('r.openedAt IS NULL')
      .andWhere(`r.createdAt < NOW() - make_interval(days => i.responseTimeDays)`);
  }

  async listOverdue() {
    const rows = await this.overdueQuery().orderBy('r.createdAt', 'ASC').getMany();
    const now = Date.now();
    return rows.map((r) => ({
      id: r.id,
      sentAt: r.createdAt,
      daysWaiting: Math.floor((now - r.createdAt.getTime()) / 86_400_000),
      responseTimeDays: r.institution.responseTimeDays,
      followedUpAt: r.followedUpAt,
      followUpNote: r.followUpNote,
      institution: {
        id: r.institution.id,
        name: r.institution.name,
        phone: r.institution.phone,
        email: r.institution.email,
      },
    }));
  }

  async followUp(recipientId: string, note: string, _me: AuthUser) {
    const rec = await this.recipients.findOne({ where: { id: recipientId } });
    if (!rec) throw new NotFoundException('Alert not found.');
    await this.recipients.update(rec.id, { followedUpAt: new Date(), followUpNote: note });
    return { ok: true };
  }

  @Cron(CronExpression.EVERY_HOUR)
  async raiseAlerts() {
    try {
      const fresh = await this.overdueQuery().andWhere('r.overdueAlertedAt IS NULL').getMany();
      if (!fresh.length) return;
      await this.recipients.update(
        fresh.map((r) => r.id),
        { overdueAlertedAt: new Date() },
      );
      const managers = await this.users.idsWithRole(Role.INSTITUTION_MANAGER);
      await this.notifications.notify(
        managers,
        'Reports waiting for a response',
        `${fresh.length} report(s) have not been opened within the agreed time.`,
        '/staff/alerts',
      );
    } catch (e) {
      this.logger.error(`Could not raise late-response alerts: ${(e as Error).message}`);
    }
  }
}
