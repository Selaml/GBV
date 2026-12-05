import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Repository } from 'typeorm';
import { generateCode, hashCode, safeEqual } from '../../common/crypto/field-crypto';
import { AuthUser } from '../../common/decorators';
import { MessageSender, ReportSource, ReportStatus } from '../../common/enums';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { CaptchaService } from '../captcha/captcha.service';
import { Institution } from '../institutions/institution.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { StorageService } from '../storage/storage.service';
import { UsersService } from '../users/users.service';
import { ReportEvidence } from './entities/report-evidence.entity';
import { ReportMessage } from './entities/report-message.entity';
import { ReportRecipient } from './entities/report-recipient.entity';
import { ReportStatusEvent } from './entities/report-status-event.entity';
import { Report } from './entities/report.entity';
import { MeetingAction, ReportContactService } from './report-contact.service';
import {
  AddRecipientsDto,
  ContactCardDto,
  CreateAssistedReportDto,
  ProposeMeetingDto,
  RecipientChoiceDto,
  ReportFieldsDto,
  SubmitReportDto,
} from './reports.dto';
import { messageView } from './message-view';
import { SpamService } from './spam.service';

/**
 * Who is asking: a signed-in user, and/or someone holding the reference code.
 * The code alone only opens an anonymous report that has not been sent yet;
 * once sent, the report belongs to an account (code + PIN).
 */
export interface ReportAccessor {
  user?: AuthUser;
  referenceCode?: string;
}

const MAX_EVIDENCE = 10;

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Report) private readonly reports: Repository<Report>,
    @InjectRepository(ReportRecipient) private readonly recipients: Repository<ReportRecipient>,
    @InjectRepository(ReportEvidence) private readonly evidence: Repository<ReportEvidence>,
    @InjectRepository(ReportMessage) private readonly messages: Repository<ReportMessage>,
    @InjectRepository(Institution) private readonly institutions: Repository<Institution>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly spam: SpamService,
    private readonly captcha: CaptchaService,
    private readonly storage: StorageService,
    private readonly users: UsersService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
    private readonly contact: ReportContactService,
  ) {}

  // ---------------------------------------------------------------- access

  /** Returns 404 (not 403) when access is denied, so a report's existence is never revealed. */
  async findAccessible(id: string, acc: ReportAccessor): Promise<Report> {
    const report = await this.reports.findOne({ where: { id } });
    if (!report) throw new NotFoundException('Report not found.');
    const u = acc.user;
    if (u && (report.ownerId === u.id || report.assistedById === u.id)) return report;
    const openDraft = report.isDraft && !report.ownerId && report.source === ReportSource.ANONYMOUS;
    if (openDraft && acc.referenceCode && safeEqual(hashCode(acc.referenceCode), report.referenceHash)) return report;
    throw new NotFoundException('Report not found.');
  }

  /**
   * First-time PIN for a sent report that has no account yet (reports sent
   * before accounts existed, or registered in person by a representative).
   */
  async claim(referenceCode: string, pin: string) {
    const referenceHash = hashCode(referenceCode);
    const report = await this.reports.findOne({ where: { referenceHash } });
    const notFound = () => new NotFoundException('No sent report matches that reference code. Check it and try again.');
    if (!report || report.isDraft) throw notFound();
    if (report.ownerId) throw new ConflictException('This reference code already has an account. Sign in with your code and PIN.');
    const user = await this.dataSource.transaction(async (em) => {
      const u = await this.users.createReferenceAccount(referenceHash, pin, em);
      await em.update(Report, report.id, { ownerId: u.id });
      return u;
    });
    void this.audit.log({ id: user.id, username: user.username }, 'auth.claim_reference', 'Report', report.id);
    return this.auth.issueSession(user);
  }

  // ---------------------------------------------------------------- views

  async view(report: Report) {
    const [evidence, recipients] = await Promise.all([
      this.evidence.find({ where: { reportId: report.id }, order: { createdAt: 'ASC' } }),
      this.recipients.find({
        where: { reportId: report.id },
        relations: { institution: true, events: true, messages: true, meetings: true },
        order: {
          createdAt: 'ASC',
          events: { createdAt: 'ASC' },
          messages: { createdAt: 'ASC' },
          meetings: { createdAt: 'DESC' },
        },
      }),
    ]);
    return {
      id: report.id,
      source: report.source,
      isDraft: report.isDraft,
      violenceType: report.violenceType,
      incidentDate: report.incidentDate,
      region: report.region,
      city: report.city,
      locationDetail: report.locationDetail,
      description: report.description,
      perpetratorDetails: report.perpetratorDetails,
      contactInfo: report.contactInfo,
      involvesMinor: report.involvesMinor,
      consentStatement: report.consentStatement,
      submittedAt: report.submittedAt,
      createdAt: report.createdAt,
      evidence: evidence.map((e) => ({
        id: e.id,
        originalName: e.originalName,
        mimeType: e.mimeType,
        size: e.size,
        sha256: e.sha256,
        createdAt: e.createdAt,
      })),
      recipients: recipients.map((r) => ({
        id: r.id,
        status: r.status,
        share: r.share,
        consentAt: r.consentAt,
        openedAt: r.openedAt,
        institution: {
          id: r.institution.id,
          name: r.institution.name,
          type: r.institution.type,
          phone: r.institution.phone,
          hotline: r.institution.hotline,
          email: r.institution.email,
          address: r.institution.address,
          workingHours: r.institution.workingHours,
        },
        events: r.events.map((e) => ({ id: e.id, status: e.status, note: e.note, createdAt: e.createdAt })),
        messages: r.messages.map(messageView),
        unread: r.messages.filter((m) => m.sender === MessageSender.INSTITUTION && !m.readAt).length,
        contactCard: r.contactCard,
        contactSharedAt: r.contactSharedAt,
        meetings: r.meetings.map(ReportContactService.view),
      })),
    };
  }

  private async summaries(where: { ownerId?: string; assistedById?: string }) {
    const list = await this.reports.find({
      where,
      relations: { recipients: { institution: true } },
      order: { createdAt: 'DESC' },
    });
    return list.map((r) => ({
      id: r.id,
      source: r.source,
      violenceType: r.violenceType,
      isDraft: r.isDraft,
      createdAt: r.createdAt,
      submittedAt: r.submittedAt,
      recipients: r.recipients.map((x) => ({ id: x.id, institutionName: x.institution.name, status: x.status })),
    }));
  }

  listMine(userId: string) {
    return this.summaries({ ownerId: userId });
  }

  listAssisted(repId: string) {
    return this.summaries({ assistedById: repId });
  }

  // ---------------------------------------------------------------- drafts

  async createDraft(dto: ReportFieldsDto, user?: AuthUser) {
    const referenceCode = generateCode();
    const report = await this.reports.save(
      this.reports.create({
        ...dto,
        source: user ? ReportSource.REGISTERED : ReportSource.ANONYMOUS,
        ownerId: user?.id ?? null,
        referenceHash: hashCode(referenceCode),
      }),
    );
    return { referenceCode, report: await this.view(report) };
  }

  async createAssisted(dto: CreateAssistedReportDto, rep: AuthUser) {
    const referenceCode = generateCode();
    const report = await this.reports.save(
      this.reports.create({
        ...dto,
        source: ReportSource.ASSISTED,
        assistedById: rep.id,
        referenceHash: hashCode(referenceCode),
      }),
    );
    void this.audit.log(rep, 'report.create_assisted', 'Report', report.id);
    return { referenceCode, report: await this.view(report) };
  }

  async updateDraft(id: string, dto: ReportFieldsDto, acc: ReportAccessor) {
    const report = await this.findAccessible(id, acc);
    if (!report.isDraft) throw new BadRequestException('This report was already sent and can no longer be edited.');
    Object.assign(report, dto);
    return this.view(await this.reports.save(report));
  }

  async deleteDraft(id: string, acc: ReportAccessor) {
    const report = await this.findAccessible(id, acc);
    if (!report.isDraft) throw new BadRequestException('A sent report cannot be deleted here.');
    const files = await this.evidence.find({ where: { reportId: id } });
    await Promise.all(files.map((f) => this.storage.remove(f.storageKey)));
    await this.reports.delete(id);
    return { ok: true };
  }

  // ---------------------------------------------------------------- submit

  private async checkInstitutions(choices: RecipientChoiceDto[]) {
    const ids = [...new Set(choices.map((c) => c.institutionId))];
    if (ids.length !== choices.length) throw new BadRequestException('Each institution can be chosen only once.');
    const found = await this.institutions.find({ where: { id: In(ids), isActive: true } });
    if (found.length !== ids.length) throw new BadRequestException('One of the chosen institutions was not found.');
    const offline = found.filter((i) => !i.acceptsReports);
    if (offline.length) {
      const i = offline[0];
      throw new BadRequestException(
        `${i.name} cannot receive reports online yet. Contact them directly${i.phone ? ` on ${i.phone}` : ''}.`,
      );
    }
    return found;
  }

  private async createRecipients(report: Report, choices: RecipientChoiceDto[], actorId: string | null) {
    const now = new Date();
    await this.dataSource.transaction(async (em) => {
      for (const c of choices) {
        const rec = await em.save(
          em.create(ReportRecipient, {
            reportId: report.id,
            institutionId: c.institutionId,
            share: c.share,
            consentAt: now,
            status: ReportStatus.SUBMITTED,
            lastStatusAt: now,
          }),
        );
        await em.save(
          em.create(ReportStatusEvent, {
            recipientId: rec.id,
            status: ReportStatus.SUBMITTED,
            note: null,
            actorId,
          }),
        );
      }
    });
    const focal = await this.users.focalPersonIds(choices.map((c) => c.institutionId));
    await this.notifications.notify(focal, 'New report waiting', 'A new report was sent to your institution.', '/staff/inbox');
  }

  /**
   * Sends the report. An anonymous report also creates its private account here:
   * the reference code + the PIN chosen now. Returns a session for that account.
   */
  async submit(id: string, dto: SubmitReportDto, acc: ReportAccessor) {
    const report = await this.findAccessible(id, acc);
    if (!report.isDraft) throw new BadRequestException('This report was already sent.');
    const anonymous = !report.ownerId && report.source === ReportSource.ANONYMOUS;
    if (anonymous && !dto.pin) throw new BadRequestException('Choose a PIN to protect your report.');
    if (!acc.user) this.captcha.verify(dto.captchaToken, dto.captchaAnswer);
    report.contentHash = await this.spam.check(report, dto.website);
    await this.checkInstitutions(dto.recipients);

    report.isDraft = false;
    report.submittedAt = new Date();
    let session: ReturnType<AuthService['issueSession']> | null = null;
    if (anonymous) {
      const user = await this.dataSource.transaction(async (em) => {
        const u = await this.users.createReferenceAccount(report.referenceHash, dto.pin!, em);
        report.ownerId = u.id;
        await em.save(report);
        return u;
      });
      session = this.auth.issueSession(user);
    } else {
      await this.reports.save(report);
    }
    await this.createRecipients(report, dto.recipients, acc.user?.id ?? null);
    if (report.source === ReportSource.ASSISTED) void this.audit.log(acc.user, 'report.submit_assisted', 'Report', report.id);
    return { report: await this.view(report), session };
  }

  async addRecipients(id: string, dto: AddRecipientsDto, acc: ReportAccessor) {
    const report = await this.findAccessible(id, acc);
    if (report.isDraft) throw new BadRequestException('Send the report first.');
    const existing = await this.recipients.find({ where: { reportId: id } });
    const dupe = dto.recipients.find((c) => existing.some((e) => e.institutionId === c.institutionId));
    if (dupe) throw new BadRequestException('This report was already sent to one of those institutions.');
    await this.checkInstitutions(dto.recipients);
    await this.createRecipients(report, dto.recipients, acc.user?.id ?? null);
    return this.view(report);
  }

  // ---------------------------------------------------------------- messages

  async survivorMessage(id: string, recipientId: string, body: string, acc: ReportAccessor) {
    const report = await this.findAccessible(id, acc);
    const rec = await this.recipients.findOne({ where: { id: recipientId, reportId: report.id } });
    if (!rec) throw new NotFoundException('Not found.');
    await this.messages.save(
      this.messages.create({ recipientId: rec.id, sender: MessageSender.SURVIVOR, body, authorId: acc.user?.id ?? null }),
    );
    const focal = await this.users.focalPersonIds([rec.institutionId]);
    await this.notifications.notify(focal, 'New message', 'There is a new message on a report.', `/staff/inbox/${rec.id}`);
    return this.view(report);
  }

  // ---------------------------------------------------------------- secure chat

  /** All chats of this account: one per report + institution, newest activity first. */
  async conversations(userId: string) {
    const recs = await this.recipients
      .createQueryBuilder('r')
      .innerJoinAndSelect('r.report', 'rep')
      .innerJoinAndSelect('r.institution', 'inst')
      .leftJoinAndSelect('r.messages', 'm')
      .where('rep.ownerId = :userId', { userId })
      .andWhere('rep.isDraft = false')
      .getMany();
    return recs
      .map((r) => {
        const msgs = [...r.messages].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
        const last = msgs[msgs.length - 1];
        return {
          reportId: r.reportId,
          recipientId: r.id,
          institution: { id: r.institution.id, name: r.institution.name, type: r.institution.type },
          violenceType: r.report.violenceType,
          status: r.status,
          lastMessage: last ? messageView(last) : null,
          lastActivityAt: (last?.createdAt ?? r.createdAt).toISOString(),
          unread: msgs.filter((m) => m.sender === MessageSender.INSTITUTION && !m.readAt).length,
        };
      })
      .sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
  }

  private async chatRecipient(id: string, recipientId: string, acc: ReportAccessor) {
    const report = await this.findAccessible(id, acc);
    if (report.isDraft) throw new BadRequestException('Send the report first.');
    const rec = await this.recipients.findOne({ where: { id: recipientId, reportId: report.id } });
    if (!rec) throw new NotFoundException('Not found.');
    return { report, rec };
  }

  /** Messages of one chat. Opening it marks the institution's messages as seen. */
  async chatMessages(id: string, recipientId: string, acc: ReportAccessor) {
    const { rec } = await this.chatRecipient(id, recipientId, acc);
    await this.messages.update(
      { recipientId: rec.id, sender: MessageSender.INSTITUTION, readAt: IsNull() },
      { readAt: new Date() },
    );
    const list = await this.messages.find({ where: { recipientId: rec.id }, order: { createdAt: 'ASC' } });
    return list.map(messageView);
  }

  async survivorAttachment(id: string, recipientId: string, file: Express.Multer.File | undefined, caption: string, acc: ReportAccessor) {
    const { rec } = await this.chatRecipient(id, recipientId, acc);
    this.storage.assertAllowed(file);
    const stored = await this.storage.save(file);
    await this.messages.save(
      this.messages.create({
        recipientId: rec.id,
        sender: MessageSender.SURVIVOR,
        body: caption.trim().slice(0, 4000),
        authorId: acc.user?.id ?? null,
        attachmentKey: stored.storageKey,
        attachmentName: file.originalname.slice(0, 200),
        attachmentMime: stored.mimeType,
        attachmentSize: stored.size,
      }),
    );
    const focal = await this.users.focalPersonIds([rec.institutionId]);
    await this.notifications.notify(focal, 'New message', 'There is a new message on a report.', `/staff/inbox/${rec.id}`);
    return this.chatMessages(id, recipientId, acc);
  }

  async readAttachment(id: string, recipientId: string, messageId: string, acc: ReportAccessor) {
    const { rec } = await this.chatRecipient(id, recipientId, acc);
    const m = await this.messages.findOne({ where: { id: messageId, recipientId: rec.id } });
    if (!m?.attachmentKey) throw new NotFoundException('File not found.');
    return { m, data: await this.storage.read(m.attachmentKey) };
  }

  // ---------------------------------------------------------------- safe contact & meetings

  private async ownRecipient(id: string, recipientId: string, acc: ReportAccessor) {
    const report = await this.findAccessible(id, acc);
    if (report.isDraft) throw new BadRequestException('Send the report first.');
    const rec = await this.recipients.findOne({ where: { id: recipientId, reportId: report.id } });
    if (!rec) throw new NotFoundException('Not found.');
    return { report, rec };
  }

  private async tellInstitution(rec: ReportRecipient) {
    const focal = await this.users.focalPersonIds([rec.institutionId]);
    await this.notifications.notify(focal, 'Report update', 'There is an update on a report.', `/staff/inbox/${rec.id}`);
  }

  async shareContact(id: string, recipientId: string, dto: ContactCardDto, acc: ReportAccessor) {
    const { report, rec } = await this.ownRecipient(id, recipientId, acc);
    await this.contact.setContact(rec, dto);
    void this.audit.log(acc.user, 'report.contact_share', 'ReportRecipient', rec.id);
    await this.tellInstitution(rec);
    return this.view(report);
  }

  async withdrawContact(id: string, recipientId: string, acc: ReportAccessor) {
    const { report, rec } = await this.ownRecipient(id, recipientId, acc);
    await this.contact.clearContact(rec);
    void this.audit.log(acc.user, 'report.contact_withdraw', 'ReportRecipient', rec.id);
    return this.view(report);
  }

  async proposeMeeting(id: string, recipientId: string, dto: ProposeMeetingDto, acc: ReportAccessor) {
    const { report, rec } = await this.ownRecipient(id, recipientId, acc);
    await this.contact.propose(rec, MessageSender.SURVIVOR, dto, acc.user?.id ?? null);
    await this.tellInstitution(rec);
    return this.view(report);
  }

  async answerMeeting(id: string, recipientId: string, meetingId: string, action: MeetingAction, acc: ReportAccessor) {
    const { report, rec } = await this.ownRecipient(id, recipientId, acc);
    await this.contact.respond(rec, meetingId, MessageSender.SURVIVOR, action, acc.user?.id ?? null);
    await this.tellInstitution(rec);
    return this.view(report);
  }

  // ---------------------------------------------------------------- evidence

  async addEvidence(id: string, file: Express.Multer.File | undefined, acc: ReportAccessor) {
    const report = await this.findAccessible(id, acc);
    this.storage.assertAllowed(file);
    const count = await this.evidence.count({ where: { reportId: id } });
    if (count >= MAX_EVIDENCE) throw new BadRequestException(`You can add up to ${MAX_EVIDENCE} files.`);
    const stored = await this.storage.save(file);
    await this.evidence.save(
      this.evidence.create({
        reportId: report.id,
        originalName: file.originalname.slice(0, 200),
        mimeType: stored.mimeType,
        size: stored.size,
        sha256: stored.sha256,
        storageKey: stored.storageKey,
      }),
    );
    return this.view(report);
  }

  async removeEvidence(id: string, evidenceId: string, acc: ReportAccessor) {
    const report = await this.findAccessible(id, acc);
    if (!report.isDraft) throw new BadRequestException('Files on a sent report cannot be removed.');
    const ev = await this.evidence.findOne({ where: { id: evidenceId, reportId: id } });
    if (!ev) throw new NotFoundException('File not found.');
    await this.storage.remove(ev.storageKey);
    await this.evidence.delete(ev.id);
    return this.view(report);
  }

  async readEvidence(id: string, evidenceId: string, acc: ReportAccessor) {
    await this.findAccessible(id, acc);
    const ev = await this.evidence.findOne({ where: { id: evidenceId, reportId: id } });
    if (!ev) throw new NotFoundException('File not found.');
    return { ev, data: await this.storage.read(ev.storageKey) };
  }
}
