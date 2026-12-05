import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { hashCode } from '../../common/crypto/field-crypto';
import { AuthUser } from '../../common/decorators';
import { DonationCategory, DonationStatus, FundDirection, FundTxStatus, ReportStatus, Role } from '../../common/enums';
import { AuditService } from '../audit/audit.service';
import { CaptchaService } from '../captcha/captcha.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ReportRecipient } from '../reports/entities/report-recipient.entity';
import { Report } from '../reports/entities/report.entity';
import { StorageService } from '../storage/storage.service';
import { UsersService } from '../users/users.service';
import { DonationApplication, DonationDocument, FundTransaction } from './donations.entities';
import { ApplyDto, ContributeDto, DecisionDto, PayDto, RecordIncomeDto, VerifyDto } from './donations.dto';

const VERIFIED_STATUSES = [ReportStatus.VERIFIED, ReportStatus.IN_PROGRESS, ReportStatus.CLOSED];

@Injectable()
export class DonationsService {
  constructor(
    @InjectRepository(DonationApplication) private readonly apps: Repository<DonationApplication>,
    @InjectRepository(DonationDocument) private readonly docs: Repository<DonationDocument>,
    @InjectRepository(FundTransaction) private readonly txs: Repository<FundTransaction>,
    @InjectRepository(Report) private readonly reports: Repository<Report>,
    @InjectRepository(ReportRecipient) private readonly recipients: Repository<ReportRecipient>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly storage: StorageService,
    private readonly captcha: CaptchaService,
    private readonly users: UsersService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  // ------------------------------------------------------------ applicant

  async apply(me: AuthUser, dto: ApplyDto) {
    const open = await this.apps.count({
      where: {
        applicantId: me.id,
        status: In([DonationStatus.SUBMITTED, DonationStatus.ASSIGNED, DonationStatus.VERIFIED, DonationStatus.APPROVED]),
      },
    });
    if (open >= 2) throw new BadRequestException('You already have applications being reviewed.');

    let linkedReportId: string | null = null;
    let institutionVerified = false;
    if (dto.referenceCode) {
      const report = await this.reports.findOne({ where: { referenceHash: hashCode(dto.referenceCode) } });
      if (!report || (report.ownerId && report.ownerId !== me.id)) {
        throw new BadRequestException('No report matches that reference code.');
      }
      linkedReportId = report.id;
      institutionVerified =
        (await this.recipients.count({ where: { reportId: report.id, status: In(VERIFIED_STATUSES) } })) > 0;
    }
    const needs = [...new Set(dto.needs)];
    const wantsMoney = needs.includes('MONEY');
    if (wantsMoney && (!dto.category || !dto.amountRequested)) {
      throw new BadRequestException('For money, choose what it is for and how much you need.');
    }
    const amountRequested = wantsMoney ? dto.amountRequested! : 0;
    const threshold = this.config.get<number>('largeDonationThreshold') ?? 20000;
    const app = await this.apps.save(
      this.apps.create({
        applicantId: me.id,
        needs,
        preferredArea: dto.preferredArea?.trim() || null,
        category: wantsMoney ? dto.category! : DonationCategory.OTHER,
        amountRequested,
        reason: dto.reason,
        payeeDetails: dto.payeeDetails ?? null,
        region: dto.region ?? null,
        linkedReportId,
        institutionVerified,
        approvalsRequired: amountRequested >= threshold ? 2 : 1,
      }),
    );
    const officers = await this.users.idsWithRole(Role.DONATION_OFFICER);
    await this.notifications.notify(officers, 'New request for help', undefined, '/staff/donations');
    return this.applicantView(app);
  }

  private applicantView(a: DonationApplication) {
    return {
      id: a.id,
      needs: a.needs,
      preferredArea: a.preferredArea,
      category: a.category,
      amountRequested: a.amountRequested,
      amountApproved: a.amountApproved,
      currency: a.currency,
      reason: a.reason,
      payeeDetails: a.payeeDetails,
      status: a.status,
      institutionVerified: a.institutionVerified,
      decisionReason: a.decisionReason,
      createdAt: a.createdAt,
      updatedAt: a.updatedAt,
    };
  }

  async mine(me: AuthUser) {
    const list = await this.apps.find({ where: { applicantId: me.id }, order: { createdAt: 'DESC' } });
    if (!list.length) return [];
    const docs = await this.docs.find({ where: { applicationId: In(list.map((a) => a.id)) } });
    return list.map((a) => ({
      ...this.applicantView(a),
      documents: docs
        .filter((d) => d.applicationId === a.id)
        .map((d) => ({ id: d.id, originalName: d.originalName, size: d.size, createdAt: d.createdAt })),
    }));
  }

  async addDocument(me: AuthUser, id: string, file: Express.Multer.File | undefined) {
    const a = await this.apps.findOne({ where: { id, applicantId: me.id } });
    if (!a) throw new NotFoundException('Application not found.');
    if (![DonationStatus.SUBMITTED, DonationStatus.ASSIGNED].includes(a.status)) {
      throw new BadRequestException('Documents can only be added while the application is being checked.');
    }
    if ((await this.docs.count({ where: { applicationId: id } })) >= 10) throw new BadRequestException('Up to 10 documents.');
    this.storage.assertAllowed(file);
    const stored = await this.storage.save(file);
    await this.docs.save(
      this.docs.create({
        applicationId: id,
        originalName: file.originalname.slice(0, 200),
        mimeType: stored.mimeType,
        size: stored.size,
        sha256: stored.sha256,
        storageKey: stored.storageKey,
      }),
    );
    return { ok: true };
  }

  // ------------------------------------------------------------ staff

  /** Staff view: never the report's content — only whether an institution verified it. */
  private async staffView(a: DonationApplication) {
    const [docs, applicant] = await Promise.all([
      this.docs.find({ where: { applicationId: a.id }, order: { createdAt: 'ASC' } }),
      this.users.findById(a.applicantId),
    ]);
    return {
      ...this.applicantView(a),
      applicantUsername: applicant?.username ?? 'deleted account',
      region: a.region,
      socialWorkerId: a.socialWorkerId,
      socialWorkerNote: a.socialWorkerNote,
      approvals: a.approvals,
      approvalsRequired: a.approvalsRequired,
      hasLinkedReport: !!a.linkedReportId,
      documents: docs.map((d) => ({ id: d.id, originalName: d.originalName, mimeType: d.mimeType, size: d.size, sha256: d.sha256 })),
    };
  }

  async listForStaff(me: AuthUser, status?: DonationStatus) {
    const isOfficer = me.roles.includes(Role.DONATION_OFFICER);
    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    // Social workers only see applications assigned to them.
    if (!isOfficer) where.socialWorkerId = me.id;
    const list = await this.apps.find({ where, order: { createdAt: 'DESC' }, take: 200 });
    return Promise.all(list.map((a) => this.staffView(a)));
  }

  private async getForStaff(id: string, me: AuthUser) {
    const a = await this.apps.findOne({ where: { id } });
    if (!a) throw new NotFoundException('Application not found.');
    if (!me.roles.includes(Role.DONATION_OFFICER) && a.socialWorkerId !== me.id) {
      throw new NotFoundException('Application not found.');
    }
    return a;
  }

  async getStaffView(id: string, me: AuthUser) {
    return this.staffView(await this.getForStaff(id, me));
  }

  async readDocument(id: string, docId: string, me: AuthUser) {
    await this.getForStaff(id, me);
    const d = await this.docs.findOne({ where: { id: docId, applicationId: id } });
    if (!d) throw new NotFoundException('Document not found.');
    void this.audit.log(me, 'donation.document_view', 'DonationDocument', d.id);
    return { doc: d, data: await this.storage.read(d.storageKey) };
  }

  async assign(id: string, socialWorkerId: string, me: AuthUser) {
    const a = await this.getForStaff(id, me);
    const sw = await this.users.findById(socialWorkerId);
    if (!sw?.roles.includes(Role.SOCIAL_WORKER)) throw new BadRequestException('That account is not a social worker.');
    if (![DonationStatus.SUBMITTED, DonationStatus.ASSIGNED].includes(a.status)) {
      throw new BadRequestException('This application is past the checking stage.');
    }
    a.socialWorkerId = sw.id;
    a.status = DonationStatus.ASSIGNED;
    await this.apps.save(a);
    await this.notifications.notify(sw.id, 'An application was assigned to you', undefined, '/staff/donations');
    return this.staffView(a);
  }

  async verify(id: string, dto: VerifyDto, me: AuthUser) {
    const a = await this.getForStaff(id, me);
    if (a.socialWorkerId !== me.id) throw new ForbiddenException('Only the assigned social worker can verify.');
    if (a.status !== DonationStatus.ASSIGNED) throw new BadRequestException('This application is not waiting for a check.');
    a.status = dto.verified ? DonationStatus.VERIFIED : DonationStatus.NOT_VERIFIED;
    a.socialWorkerNote = dto.note;
    await this.apps.save(a);
    const officers = await this.users.idsWithRole(Role.DONATION_OFFICER);
    await this.notifications.notify(officers, 'An application is ready for a decision', undefined, '/staff/donations');
    return this.staffView(a);
  }

  /** Large amounts need two different officers to approve. */
  async approve(id: string, dto: DecisionDto, me: AuthUser) {
    const a = await this.getForStaff(id, me);
    if (a.status !== DonationStatus.VERIFIED) {
      throw new BadRequestException('Only applications verified by a social worker can be approved.');
    }
    if (a.approvals.some((x) => x.officerId === me.id)) throw new BadRequestException('You have already approved this.');
    const amount = dto.amountApproved ?? a.amountApproved ?? a.amountRequested;
    if (amount > a.amountRequested) throw new BadRequestException('Cannot approve more than was requested.');
    a.amountApproved = amount;
    a.approvals = [...a.approvals, { officerId: me.id, at: new Date().toISOString() }];
    const threshold = this.config.get<number>('largeDonationThreshold') ?? 20000;
    a.approvalsRequired = Math.max(a.approvalsRequired, amount >= threshold ? 2 : 1);
    if (a.approvals.length >= a.approvalsRequired) {
      a.status = DonationStatus.APPROVED;
      a.decisionReason = dto.reason ?? null;
      await this.notifications.notify(a.applicantId, 'You have a new update', undefined, '/my/support');
    }
    await this.apps.save(a);
    return this.staffView(a);
  }

  async reject(id: string, dto: DecisionDto, me: AuthUser) {
    const a = await this.getForStaff(id, me);
    if ([DonationStatus.APPROVED, DonationStatus.PAID, DonationStatus.REJECTED].includes(a.status)) {
      throw new BadRequestException('This application already has a final decision.');
    }
    if (!dto.reason) throw new BadRequestException('Please give the reason for rejecting.');
    a.status = DonationStatus.REJECTED;
    a.decisionReason = dto.reason;
    await this.apps.save(a);
    await this.notifications.notify(a.applicantId, 'You have a new update', undefined, '/my/support');
    return this.staffView(a);
  }

  /** Records the disbursement from the central fund (paid directly to the service where possible). */
  async pay(id: string, dto: PayDto, me: AuthUser) {
    const a = await this.getForStaff(id, me);
    if (a.status !== DonationStatus.APPROVED || !a.amountApproved) throw new BadRequestException('Only approved applications can be paid.');
    const { balance } = await this.fundSummary();
    if (balance < a.amountApproved) throw new BadRequestException('The fund does not have enough money for this payment.');
    await this.dataSource.transaction(async (em) => {
      await em.save(
        em.create(FundTransaction, {
          direction: FundDirection.OUT,
          amount: a.amountApproved!,
          status: FundTxStatus.CONFIRMED,
          method: dto.method,
          reference: dto.reference,
          applicationId: a.id,
          recordedById: me.id,
        }),
      );
      await em.update(DonationApplication, a.id, { status: DonationStatus.PAID });
    });
    await this.notifications.notify(a.applicantId, 'You have a new update', undefined, '/my/support');
    return this.staffView(await this.getForStaff(id, me));
  }

  async socialWorkers() {
    const ids = await this.users.idsWithRole(Role.SOCIAL_WORKER);
    const users = await Promise.all(ids.map((id) => this.users.findById(id)));
    return users.filter((u) => !!u).map((u) => ({ id: u!.id, username: u!.username }));
  }

  // ------------------------------------------------------------ fund

  async contribute(dto: ContributeDto, user?: AuthUser) {
    if (!user) this.captcha.verify(dto.captchaToken, dto.captchaAnswer);
    const tx = await this.txs.save(
      this.txs.create({
        direction: FundDirection.IN,
        amount: dto.amount,
        purpose: dto.purpose ?? 'GENERAL',
        method: dto.method,
        reference: dto.reference ?? null,
        donorName: dto.donorName?.trim() || null,
        donorContact: dto.donorContact ?? null,
        status: FundTxStatus.PENDING,
      }),
    );
    return { id: tx.id, status: tx.status, amount: tx.amount };
  }

  async recordIncome(dto: RecordIncomeDto, me: AuthUser) {
    return this.txs.save(
      this.txs.create({
        direction: FundDirection.IN,
        amount: dto.amount,
        purpose: dto.purpose ?? 'GENERAL',
        method: dto.method,
        reference: dto.reference ?? null,
        donorName: dto.donorName ?? null,
        status: FundTxStatus.CONFIRMED,
        recordedById: me.id,
      }),
    );
  }

  async setContributionStatus(txId: string, status: FundTxStatus.CONFIRMED | FundTxStatus.CANCELLED, me: AuthUser) {
    const tx = await this.txs.findOne({ where: { id: txId } });
    if (!tx) throw new NotFoundException('Transaction not found.');
    if (tx.status !== FundTxStatus.PENDING) throw new BadRequestException('Already handled.');
    tx.status = status;
    tx.recordedById = me.id;
    return this.txs.save(tx);
  }

  listTransactions() {
    return this.txs.find({ order: { createdAt: 'DESC' }, take: 300 });
  }

  /** Public transparency numbers. */
  async fundSummary() {
    const rows = await this.txs
      .createQueryBuilder('t')
      .select('t.direction', 'direction')
      .addSelect('COALESCE(SUM(t.amount), 0)', 'total')
      .where('t.status = :s', { s: FundTxStatus.CONFIRMED })
      .groupBy('t.direction')
      .getRawMany<{ direction: FundDirection; total: string }>();
    const received = parseFloat(rows.find((r) => r.direction === FundDirection.IN)?.total ?? '0');
    const disbursed = parseFloat(rows.find((r) => r.direction === FundDirection.OUT)?.total ?? '0');
    const peopleSupported = await this.apps.count({ where: { status: DonationStatus.PAID } });
    const purposeRows = await this.txs
      .createQueryBuilder('t')
      .select('t.purpose', 'purpose')
      .addSelect('t.direction', 'direction')
      .addSelect('COALESCE(SUM(t.amount), 0)', 'total')
      .where('t.status = :s', { s: FundTxStatus.CONFIRMED })
      .groupBy('t.purpose')
      .addGroupBy('t.direction')
      .getRawMany<{ purpose: string; direction: FundDirection; total: string }>();
    const byPurpose: Record<string, { received: number; spent: number }> = {};
    for (const r of purposeRows) {
      byPurpose[r.purpose] ??= { received: 0, spent: 0 };
      byPurpose[r.purpose][r.direction === FundDirection.IN ? 'received' : 'spent'] += parseFloat(r.total);
    }
    const recent = await this.txs.find({
      where: { status: FundTxStatus.CONFIRMED },
      order: { createdAt: 'DESC' },
      take: 10,
    });
    return {
      currency: 'ETB',
      received,
      disbursed,
      balance: received - disbursed,
      peopleSupported,
      byPurpose,
      recent: recent.map((t) => ({
        direction: t.direction,
        purpose: t.purpose,
        amount: t.amount,
        donor: t.direction === FundDirection.IN ? t.donorName || 'Anonymous' : null,
        date: t.createdAt,
      })),
    };
  }
}
