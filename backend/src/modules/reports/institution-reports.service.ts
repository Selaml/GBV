import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { AuthUser } from '../../common/decorators';
import { MessageSender, ReportStatus } from '../../common/enums';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { StorageService } from '../storage/storage.service';
import { ReportEvidence } from './entities/report-evidence.entity';
import { ReportMessage } from './entities/report-message.entity';
import { ReportRecipient } from './entities/report-recipient.entity';
import { ReportStatusEvent } from './entities/report-status-event.entity';
import { Report } from './entities/report.entity';
import { messageView } from './message-view';
import { MeetingAction, ReportContactService } from './report-contact.service';
import { ProposeMeetingDto, UpdateStatusDto } from './reports.dto';

/** The focal person's view: only reports sent to their own institution, only what she agreed to share. */
@Injectable()
export class InstitutionReportsService {
  constructor(
    @InjectRepository(ReportRecipient) private readonly recipients: Repository<ReportRecipient>,
    @InjectRepository(ReportStatusEvent) private readonly events: Repository<ReportStatusEvent>,
    @InjectRepository(ReportMessage) private readonly messages: Repository<ReportMessage>,
    @InjectRepository(ReportEvidence) private readonly evidence: Repository<ReportEvidence>,
    private readonly storage: StorageService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
    private readonly contact: ReportContactService,
  ) {}

  private institutionOf(me: AuthUser): string {
    if (!me.institutionId) throw new ForbiddenException('Your account is not linked to an institution.');
    return me.institutionId;
  }

  async list(me: AuthUser, status?: ReportStatus) {
    const institutionId = this.institutionOf(me);
    const qb = this.recipients
      .createQueryBuilder('r')
      .innerJoin('r.report', 'rep')
      .select([
        'r.id',
        'r.status',
        'r.createdAt',
        'r.openedAt',
        'r.lastStatusAt',
        'rep.id',
        'rep.source',
        'rep.violenceType',
        'rep.region',
        'rep.city',
        'rep.involvesMinor',
        'rep.submittedAt',
      ])
      .where('r.institutionId = :institutionId', { institutionId })
      .orderBy('r.openedAt IS NULL', 'DESC')
      .addOrderBy('r.createdAt', 'DESC');
    if (status) qb.andWhere('r.status = :status', { status });
    const rows = await qb.getMany();
    return rows.map((r) => ({
      id: r.id,
      status: r.status,
      receivedAt: r.createdAt,
      openedAt: r.openedAt,
      lastStatusAt: r.lastStatusAt,
      source: r.report.source,
      violenceType: r.report.violenceType,
      region: r.report.region,
      city: r.report.city,
      involvesMinor: r.report.involvesMinor,
    }));
  }

  private async load(recipientId: string, me: AuthUser) {
    const institutionId = this.institutionOf(me);
    const rec = await this.recipients.findOne({
      where: { id: recipientId },
      relations: { report: true, events: true, messages: true, meetings: true },
      order: { events: { createdAt: 'ASC' }, messages: { createdAt: 'ASC' }, meetings: { createdAt: 'DESC' } },
    });
    if (!rec || rec.institutionId !== institutionId) throw new NotFoundException('Report not found.');
    return rec;
  }

  private async toView(rec: ReportRecipient) {
    const rep: Report = rec.report;
    const s = rec.share;
    const files = s.evidence
      ? await this.evidence.find({ where: { reportId: rep.id }, order: { createdAt: 'ASC' } })
      : [];
    return {
      id: rec.id,
      status: rec.status,
      share: s,
      consentAt: rec.consentAt,
      receivedAt: rec.createdAt,
      openedAt: rec.openedAt,
      source: rep.source,
      violenceType: rep.violenceType,
      incidentDate: rep.incidentDate,
      region: rep.region,
      city: rep.city,
      involvesMinor: rep.involvesMinor,
      submittedAt: rep.submittedAt,
      consentStatement: rep.consentStatement,
      description: s.description ? rep.description : null,
      locationDetail: s.location ? rep.locationDetail : null,
      perpetratorDetails: s.perpetrator ? rep.perpetratorDetails : null,
      contactInfo: s.contact ? rep.contactInfo : null,
      evidence: files.map((e) => ({
        id: e.id,
        originalName: e.originalName,
        mimeType: e.mimeType,
        size: e.size,
        sha256: e.sha256,
        createdAt: e.createdAt,
      })),
      events: rec.events.map((e) => ({ id: e.id, status: e.status, note: e.note, createdAt: e.createdAt })),
      messages: rec.messages.map(messageView),
      unread: rec.messages.filter((m) => m.sender === MessageSender.SURVIVOR && !m.readAt).length,
      // The card itself is fetched separately so each view is audit-logged.
      hasContactCard: !!rec.contactCard,
      contactSharedAt: rec.contactSharedAt,
      meetings: rec.meetings.map(ReportContactService.view),
    };
  }

  private async markSurvivorMessagesRead(recipientId: string) {
    await this.messages.update({ recipientId, sender: MessageSender.SURVIVOR, readAt: IsNull() }, { readAt: new Date() });
  }

  /** The chat only: checked every few seconds while open, so it is not audit-logged like opening the report. */
  async chatMessages(recipientId: string, me: AuthUser) {
    const rec = await this.load(recipientId, me);
    await this.markSurvivorMessagesRead(rec.id);
    const list = await this.messages.find({ where: { recipientId: rec.id }, order: { createdAt: 'ASC' } });
    return list.map(messageView);
  }

  async attachment(recipientId: string, file: Express.Multer.File | undefined, caption: string, me: AuthUser) {
    const rec = await this.load(recipientId, me);
    this.storage.assertAllowed(file);
    const stored = await this.storage.save(file);
    await this.messages.save(
      this.messages.create({
        recipientId: rec.id,
        sender: MessageSender.INSTITUTION,
        body: caption.trim().slice(0, 4000),
        authorId: me.id,
        attachmentKey: stored.storageKey,
        attachmentName: file.originalname.slice(0, 200),
        attachmentMime: stored.mimeType,
        attachmentSize: stored.size,
      }),
    );
    void this.audit.log(me, 'report.message_file', 'ReportRecipient', rec.id);
    await this.notifyOwner(rec);
    return this.chatMessages(recipientId, me);
  }

  async readAttachment(recipientId: string, messageId: string, me: AuthUser) {
    const rec = await this.load(recipientId, me);
    const m = await this.messages.findOne({ where: { id: messageId, recipientId: rec.id } });
    if (!m?.attachmentKey) throw new NotFoundException('File not found.');
    void this.audit.log(me, 'report.message_file_download', 'ReportMessage', m.id);
    return { m, data: await this.storage.read(m.attachmentKey) };
  }

  async readContact(recipientId: string, me: AuthUser) {
    const rec = await this.load(recipientId, me);
    if (!rec.contactCard) throw new NotFoundException('The survivor has not shared a contact card, or took it back.');
    void this.audit.log(me, 'report.contact_view', 'ReportRecipient', rec.id);
    return { ...rec.contactCard, sharedAt: rec.contactSharedAt };
  }

  async proposeMeeting(recipientId: string, dto: ProposeMeetingDto, me: AuthUser) {
    const rec = await this.load(recipientId, me);
    await this.contact.propose(rec, MessageSender.INSTITUTION, dto, me.id);
    void this.audit.log(me, 'report.meeting_propose', 'ReportRecipient', rec.id);
    await this.notifyOwner(rec);
    return this.toView(await this.load(recipientId, me));
  }

  async answerMeeting(recipientId: string, meetingId: string, action: MeetingAction, me: AuthUser) {
    const rec = await this.load(recipientId, me);
    await this.contact.respond(rec, meetingId, MessageSender.INSTITUTION, action, me.id);
    void this.audit.log(me, `report.meeting_${action}`, 'ReportRecipient', rec.id, { meetingId });
    await this.notifyOwner(rec);
    return this.toView(await this.load(recipientId, me));
  }

  /** Opening a report marks it as received, and every opening is audit-logged. */
  async open(recipientId: string, me: AuthUser) {
    const rec = await this.load(recipientId, me);
    void this.audit.log(me, 'report.view', 'ReportRecipient', rec.id);
    await this.markSurvivorMessagesRead(rec.id);
    if (!rec.openedAt) {
      const now = new Date();
      rec.openedAt = now;
      if (rec.status === ReportStatus.SUBMITTED) {
        rec.status = ReportStatus.RECEIVED;
        rec.lastStatusAt = now;
        const ev = await this.events.save(
          this.events.create({ recipientId: rec.id, status: ReportStatus.RECEIVED, note: null, actorId: me.id }),
        );
        rec.events = [...rec.events, ev];
        await this.notifyOwner(rec);
      }
      await this.recipients.update(rec.id, {
        openedAt: rec.openedAt,
        status: rec.status,
        lastStatusAt: rec.lastStatusAt,
      });
    }
    return this.toView(rec);
  }

  async updateStatus(recipientId: string, dto: UpdateStatusDto, me: AuthUser) {
    const rec = await this.load(recipientId, me);
    if (dto.status === ReportStatus.SUBMITTED) throw new BadRequestException('A report cannot be moved back to Submitted.');
    if (dto.status === ReportStatus.CLOSED && !dto.note?.trim()) {
      throw new BadRequestException('Please add a short note explaining the outcome when closing a report.');
    }
    if (dto.status === rec.status && !dto.note) throw new BadRequestException('Nothing changed.');
    const now = new Date();
    await this.events.save(
      this.events.create({ recipientId: rec.id, status: dto.status, note: dto.note?.trim() || null, actorId: me.id }),
    );
    await this.recipients.update(rec.id, { status: dto.status, lastStatusAt: now, openedAt: rec.openedAt ?? now });
    void this.audit.log(me, 'report.status', 'ReportRecipient', rec.id, { status: dto.status });
    await this.notifyOwner(rec);
    return this.toView(await this.load(recipientId, me));
  }

  async message(recipientId: string, body: string, me: AuthUser) {
    const rec = await this.load(recipientId, me);
    await this.messages.save(
      this.messages.create({ recipientId: rec.id, sender: MessageSender.INSTITUTION, body, authorId: me.id }),
    );
    void this.audit.log(me, 'report.message', 'ReportRecipient', rec.id);
    await this.notifyOwner(rec);
    return this.toView(await this.load(recipientId, me));
  }

  async readEvidence(recipientId: string, evidenceId: string, me: AuthUser) {
    const rec = await this.load(recipientId, me);
    if (!rec.share.evidence) throw new ForbiddenException('The survivor did not share files with your institution.');
    const ev = await this.evidence.findOne({ where: { id: evidenceId, reportId: rec.reportId } });
    if (!ev) throw new NotFoundException('File not found.');
    void this.audit.log(me, 'report.evidence_download', 'ReportEvidence', ev.id);
    return { ev, data: await this.storage.read(ev.storageKey) };
  }

  /** Neutral wording only: a notification must never reveal what it is about. */
  private async notifyOwner(rec: ReportRecipient) {
    const rep = rec.report;
    const target = rep.ownerId ?? rep.assistedById;
    if (!target) return;
    const link = rep.ownerId ? `/my/reports/${rep.id}` : `/staff/assisted/${rep.id}`;
    await this.notifications.notify(target, 'You have a new update', undefined, link);
  }
}
