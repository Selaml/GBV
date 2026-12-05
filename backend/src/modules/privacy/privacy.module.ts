import { Body, Controller, Get, HttpCode, Injectable, Module, Post } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { AuthUser, CurrentUser } from '../../common/decorators';
import { AuditService } from '../audit/audit.service';
import { ConfirmPasswordDto } from '../auth/auth.dto';
import { AuthService } from '../auth/auth.service';
import { Comment, ContentReport, Post as PostEntity, UserBlock } from '../community/community.entities';
import { DonationApplication, DonationDocument } from '../donations/donations.entities';
import { EventRegistration } from '../events/events.module';
import { TherapyGrant, Voucher } from '../help/help.entities';
import { Notification } from '../notifications/notification.entity';
import { ReportEvidence } from '../reports/entities/report-evidence.entity';
import { Report } from '../reports/entities/report.entity';
import { ReportsService } from '../reports/reports.service';
import { ReportsModule } from '../reports/reports.module';
import { StorageService } from '../storage/storage.service';
import { Booking, GroupMembership } from '../therapy/therapy.entities';
import { User } from '../users/user.entity';

/**
 * The survivor's control over her own data: download everything, or delete
 * her account and everything linked to it.
 */
@Injectable()
export class PrivacyService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly reports: ReportsService,
    private readonly auth: AuthService,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
  ) {}

  async export(me: AuthUser) {
    const [profile, myReports, bookings, groups, applications, posts, comments, registrations] = await Promise.all([
      this.auth.me(me),
      this.db.getRepository(Report).find({ where: { ownerId: me.id } }),
      this.db.getRepository(Booking).find({ where: { userId: me.id }, relations: { slot: true } }),
      this.db.getRepository(GroupMembership).find({ where: { userId: me.id } }),
      this.db.getRepository(DonationApplication).find({ where: { applicantId: me.id } }),
      this.db.getRepository(PostEntity).find({ where: { authorId: me.id } }),
      this.db.getRepository(Comment).find({ where: { authorId: me.id } }),
      this.db.getRepository(EventRegistration).find({ where: { userId: me.id } }),
    ]);
    return {
      exportedAt: new Date(),
      profile,
      reports: await Promise.all(myReports.map((r) => this.reports.view(r))),
      therapySessions: bookings.map((b) => ({
        id: b.id,
        status: b.status,
        startsAt: b.slot?.startsAt,
        sessionType: b.sessionType,
        sharedNote: b.sharedNote,
      })),
      groupMemberships: groups.map((g) => ({ groupId: g.groupId, status: g.status })),
      supportApplications: applications.map((a) => ({
        id: a.id,
        category: a.category,
        amountRequested: a.amountRequested,
        reason: a.reason,
        status: a.status,
        createdAt: a.createdAt,
      })),
      stories: posts.map((p) => ({ id: p.id, title: p.title, body: p.body, status: p.status, createdAt: p.createdAt })),
      comments: comments.map((c) => ({ id: c.id, body: c.body, createdAt: c.createdAt })),
      eventRegistrations: registrations.map((r) => ({ eventId: r.eventId })),
    };
  }

  async deleteAccount(me: AuthUser, password: string) {
    await this.auth.verifyPassword(me.id, password);
    const files: string[] = [];
    await this.db.transaction(async (em) => {
      const reportIds = (await em.find(Report, { where: { ownerId: me.id }, select: { id: true } })).map((r) => r.id);
      if (reportIds.length) {
        files.push(...(await em.find(ReportEvidence, { where: { reportId: In(reportIds) } })).map((e) => e.storageKey));
        // Files sent in the secure chat.
        const chatFiles: { key: string }[] = await em.query(
          `SELECT m."attachmentKey" AS key FROM report_messages m
             JOIN report_recipients r ON r.id = m."recipientId"
            WHERE r."reportId" = ANY($1) AND m."attachmentKey" IS NOT NULL`,
          [reportIds],
        );
        files.push(...chatFiles.map((f) => f.key));
        await em.delete(Report, { id: In(reportIds) });
      }
      const appIds = (await em.find(DonationApplication, { where: { applicantId: me.id }, select: { id: true } })).map((a) => a.id);
      if (appIds.length) {
        files.push(...(await em.find(DonationDocument, { where: { applicationId: In(appIds) } })).map((d) => d.storageKey));
        await em.delete(DonationApplication, { id: In(appIds) });
      }
      const postIds = (await em.find(PostEntity, { where: { authorId: me.id }, select: { id: true } })).map((p) => p.id);
      if (postIds.length) await em.delete(Comment, { postId: In(postIds) });
      await em.delete(PostEntity, { authorId: me.id });
      await em.delete(Comment, { authorId: me.id });
      await em.delete(ContentReport, { reporterId: me.id });
      await em.delete(UserBlock, { blockerId: me.id });
      await em.delete(UserBlock, { blockedId: me.id });
      await em.delete(Booking, { userId: me.id });
      await em.delete(TherapyGrant, { userId: me.id });
      await em.delete(Voucher, { userId: me.id });
      await em.delete(GroupMembership, { userId: me.id });
      await em.delete(EventRegistration, { userId: me.id });
      await em.delete(Notification, { userId: me.id });
      await em.delete(User, { id: me.id });
    });
    await Promise.all(files.map((k) => this.storage.remove(k)));
    void this.audit.log(null, 'account.deleted_by_owner', 'User', null);
    return { ok: true };
  }
}

@Controller('privacy')
class PrivacyController {
  constructor(private readonly privacy: PrivacyService) {}

  @Get('export')
  export(@CurrentUser() me: AuthUser) {
    return this.privacy.export(me);
  }

  @Post('delete-account')
  @HttpCode(200)
  remove(@CurrentUser() me: AuthUser, @Body() dto: ConfirmPasswordDto) {
    return this.privacy.deleteAccount(me, dto.password);
  }
}

@Module({
  imports: [ReportsModule],
  controllers: [PrivacyController],
  providers: [PrivacyService],
})
export class PrivacyModule {}

