import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'crypto';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { generateCode, hashCode, sha256 } from '../../common/crypto/field-crypto';
import { AuthUser } from '../../common/decorators';
import { FundDirection, FundTxStatus, Role } from '../../common/enums';
import { AuditService } from '../audit/audit.service';
import { CaptchaService } from '../captcha/captcha.service';
import { DonationApplication, FundTransaction } from '../donations/donations.entities';
import { NotificationsService } from '../notifications/notifications.service';
import { UsersService } from '../users/users.service';
import { CreateOfferDto, GrantTherapyDto } from './help.dto';
import { HelpCategory, OfferStatus, ServiceOffer, TherapyGrant, Voucher } from './help.entities';

const monthStart = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1);
};
const tokenHash = (token: string) => sha256(`provider:${token}`);

@Injectable()
export class HelpService {
  constructor(
    @InjectRepository(ServiceOffer) private readonly offers: Repository<ServiceOffer>,
    @InjectRepository(Voucher) private readonly vouchers: Repository<Voucher>,
    @InjectRepository(TherapyGrant) private readonly grants: Repository<TherapyGrant>,
    @InjectRepository(DonationApplication) private readonly apps: Repository<DonationApplication>,
    @InjectRepository(FundTransaction) private readonly txs: Repository<FundTransaction>,
    @InjectDataSource() private readonly db: DataSource,
    private readonly captcha: CaptchaService,
    private readonly users: UsersService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  // ================================================================ offers

  async createOffer(dto: CreateOfferDto, user?: AuthUser) {
    if (!user) this.captcha.verify(dto.captchaToken, dto.captchaAnswer);
    if (dto.website) throw new BadRequestException('Something went wrong. Please try again.');
    if (!dto.privacyAgreed) throw new BadRequestException('Please agree to keep survivors’ information private.');
    const offer = await this.offers.save(
      this.offers.create({
        orgName: dto.orgName,
        orgType: dto.orgType,
        category: dto.category,
        title: dto.title,
        description: dto.description?.trim() || null,
        quantity: dto.quantity,
        period: dto.period,
        validUntil: dto.validUntil ?? null,
        region: dto.region?.trim() || null,
        city: dto.city?.trim() || null,
        address: dto.address?.trim() || null,
        contactName: dto.contactName,
        contactPhone: dto.contactPhone,
        contactEmail: dto.contactEmail ?? null,
        status: 'PENDING',
      }),
    );
    const officers = await this.users.idsWithRole(Role.DONATION_OFFICER);
    await this.notifications.notify(officers, 'New offer of help', 'An organisation offered a donated service. Please check it.', '/staff/offers');
    return { id: offer.id, status: offer.status };
  }

  /** How many of an offer are still free this month (or in total). */
  private async remaining(offer: ServiceOffer) {
    const qb = this.vouchers.createQueryBuilder('v').where('v.offerId = :id', { id: offer.id }).andWhere("v.status IN ('ISSUED','USED')");
    if (offer.period === 'MONTH') qb.andWhere('v.createdAt >= :from', { from: monthStart() });
    const given = await qb.getCount();
    return Math.max(0, offer.quantity - given);
  }

  private expired(o: ServiceOffer) {
    return !!o.validUntil && new Date(`${o.validUntil}T23:59:59`) < new Date();
  }

  private async staffOfferView(o: ServiceOffer) {
    const [remaining, issued, used] = await Promise.all([
      this.remaining(o),
      this.vouchers.count({ where: { offerId: o.id, status: In(['ISSUED', 'USED']) } }),
      this.vouchers.count({ where: { offerId: o.id, status: 'USED' } }),
    ]);
    return {
      id: o.id,
      orgName: o.orgName,
      orgType: o.orgType,
      category: o.category,
      title: o.title,
      description: o.description,
      quantity: o.quantity,
      period: o.period,
      validUntil: o.validUntil,
      region: o.region,
      city: o.city,
      address: o.address,
      contactName: o.contactName,
      contactPhone: o.contactPhone,
      contactEmail: o.contactEmail,
      status: o.status,
      expired: this.expired(o),
      hasLink: !!o.manageTokenHash,
      reviewNote: o.reviewNote,
      remaining,
      issued,
      used,
      createdAt: o.createdAt,
    };
  }

  async listOffers(status?: OfferStatus) {
    const list = await this.offers.find({ where: status ? { status } : {}, order: { createdAt: 'DESC' }, take: 300 });
    return Promise.all(list.map((o) => this.staffOfferView(o)));
  }

  private async getOffer(id: string) {
    const o = await this.offers.findOne({ where: { id } });
    if (!o) throw new NotFoundException('Offer not found.');
    return o;
  }

  /** A new private link. The token is returned once and only its hash is kept. */
  private async issueLink(o: ServiceOffer) {
    const token = randomBytes(24).toString('base64url');
    o.manageTokenHash = tokenHash(token);
    await this.offers.save(o);
    return token;
  }

  async approveOffer(id: string, me: AuthUser, note?: string) {
    const o = await this.getOffer(id);
    if (o.status !== 'PENDING' && o.status !== 'REJECTED') throw new BadRequestException('This offer was already approved.');
    o.status = 'APPROVED';
    o.reviewedById = me.id;
    o.reviewNote = note ?? null;
    const token = await this.issueLink(o);
    void this.audit.log(me, 'offer.approve', 'ServiceOffer', o.id);
    return { offer: await this.staffOfferView(o), token };
  }

  async rejectOffer(id: string, me: AuthUser, note?: string) {
    const o = await this.getOffer(id);
    if (!note?.trim()) throw new BadRequestException('Please write why (for the record).');
    o.status = 'REJECTED';
    o.reviewedById = me.id;
    o.reviewNote = note;
    o.manageTokenHash = null;
    await this.offers.save(o);
    void this.audit.log(me, 'offer.reject', 'ServiceOffer', o.id);
    return this.staffOfferView(o);
  }

  async setOfferStatus(id: string, status: 'APPROVED' | 'PAUSED' | 'ENDED', me: AuthUser) {
    const o = await this.getOffer(id);
    if (o.status === 'PENDING' || o.status === 'REJECTED') throw new BadRequestException('Approve the offer first.');
    o.status = status;
    if (status === 'ENDED') o.manageTokenHash = null;
    await this.offers.save(o);
    void this.audit.log(me, `offer.${status.toLowerCase()}`, 'ServiceOffer', o.id);
    return this.staffOfferView(o);
  }

  async newLink(id: string, me: AuthUser) {
    const o = await this.getOffer(id);
    if (o.status === 'PENDING' || o.status === 'REJECTED' || o.status === 'ENDED') throw new BadRequestException('This offer is not active.');
    const token = await this.issueLink(o);
    void this.audit.log(me, 'offer.new_link', 'ServiceOffer', o.id);
    return { token };
  }

  /** Offers a staff member can give a voucher from right now. */
  async availableOffers(category?: HelpCategory) {
    const list = await this.offers.find({ where: { status: 'APPROVED', ...(category ? { category } : {}) }, order: { createdAt: 'ASC' } });
    const out = [];
    for (const o of list) {
      if (this.expired(o)) continue;
      const remaining = await this.remaining(o);
      if (remaining > 0) out.push({ ...(await this.staffOfferView(o)), remaining });
    }
    return out;
  }

  // ================================================================ provider (private link, no account)

  private async byToken(token: string) {
    if (!token || token.length < 20) throw new NotFoundException('This link is not valid.');
    const o = await this.offers.findOne({ where: { manageTokenHash: tokenHash(token) } });
    if (!o) throw new NotFoundException('This link is not valid any more. Ask the platform staff for a new one.');
    return o;
  }

  async providerView(token: string) {
    const o = await this.byToken(token);
    const recent = await this.vouchers.find({ where: { offerId: o.id }, order: { createdAt: 'DESC' }, take: 50 });
    return {
      orgName: o.orgName,
      title: o.title,
      category: o.category,
      quantity: o.quantity,
      period: o.period,
      validUntil: o.validUntil,
      status: o.status,
      remaining: await this.remaining(o),
      used: recent.filter((v) => v.status === 'USED').length,
      // Only the nickname and the end of the code: never who the person is.
      vouchers: recent
        .filter((v) => v.status !== 'CANCELLED')
        .map((v) => ({ nickname: v.nickname, codeEnd: v.code.slice(-4), status: v.status, issuedAt: v.createdAt, usedAt: v.usedAt })),
    };
  }

  async redeem(token: string, code: string) {
    const o = await this.byToken(token);
    const v = await this.vouchers.findOne({ where: { codeHash: hashCode(code), offerId: o.id } });
    if (!v) throw new NotFoundException('No voucher with that code for your organisation.');
    if (v.status === 'USED') throw new BadRequestException(`This voucher was already used on ${v.usedAt?.toLocaleDateString()}.`);
    if (v.status === 'CANCELLED') throw new BadRequestException('This voucher was cancelled.');
    v.status = 'USED';
    v.usedAt = new Date();
    await this.vouchers.save(v);
    void this.audit.log(null, 'voucher.redeem_by_provider', 'Voucher', v.id, { offerId: o.id });
    return { nickname: v.nickname, title: o.title, usedAt: v.usedAt };
  }

  async providerSetActive(token: string, active: boolean) {
    const o = await this.byToken(token);
    if (o.status !== 'APPROVED' && o.status !== 'PAUSED') throw new ForbiddenException('This offer is not active.');
    o.status = active ? 'APPROVED' : 'PAUSED';
    await this.offers.save(o);
    return { status: o.status };
  }

  // ================================================================ survivor grants

  private async application(id: string) {
    const a = await this.apps.findOne({ where: { id } });
    if (!a) throw new NotFoundException('Application not found.');
    if (a.status === 'REJECTED') throw new BadRequestException('This application was rejected.');
    return a;
  }

  async issueVoucher(applicationId: string, offerId: string, me: AuthUser) {
    const a = await this.application(applicationId);
    const o = await this.getOffer(offerId);
    if (o.status !== 'APPROVED' || this.expired(o)) throw new BadRequestException('This offer is not available.');
    if ((await this.remaining(o)) < 1) throw new BadRequestException('Nothing is left of this offer for now.');
    const code = generateCode('V');
    const v = await this.vouchers.save(
      this.vouchers.create({
        offerId: o.id,
        userId: a.applicantId,
        applicationId: a.id,
        code,
        codeHash: hashCode(code),
        nickname: `Guest ${code.slice(-4)}`,
        issuedById: me.id,
      }),
    );
    void this.audit.log(me, 'voucher.issue', 'Voucher', v.id, { offerId: o.id, applicationId: a.id });
    await this.notifications.notify(a.applicantId, 'You have a new update', undefined, '/my/support');
    return this.applicationExtras(a.id);
  }

  async cancelVoucher(voucherId: string, me: AuthUser) {
    const v = await this.vouchers.findOne({ where: { id: voucherId } });
    if (!v) throw new NotFoundException('Voucher not found.');
    if (v.status !== 'ISSUED') throw new BadRequestException('Only unused vouchers can be cancelled.');
    v.status = 'CANCELLED';
    await this.vouchers.save(v);
    void this.audit.log(me, 'voucher.cancel', 'Voucher', v.id);
    return { ok: true };
  }

  /** Staff backup when a provider cannot use its link. */
  async staffRedeem(voucherId: string, me: AuthUser) {
    const v = await this.vouchers.findOne({ where: { id: voucherId } });
    if (!v) throw new NotFoundException('Voucher not found.');
    if (v.status !== 'ISSUED') throw new BadRequestException('Only unused vouchers can be marked as used.');
    v.status = 'USED';
    v.usedAt = new Date();
    await this.vouchers.save(v);
    void this.audit.log(me, 'voucher.redeem_by_staff', 'Voucher', v.id);
    return { ok: true };
  }

  async grantTherapy(applicationId: string, dto: GrantTherapyDto, me: AuthUser) {
    const a = await this.application(applicationId);
    if (!dto.sessions && !dto.groupAccess) throw new BadRequestException('Give at least one session or group access.');
    await this.grants.save(
      this.grants.create({
        userId: a.applicantId,
        applicationId: a.id,
        sessionsGranted: dto.sessions,
        groupAccess: dto.groupAccess,
        grantedById: me.id,
        note: dto.note ?? null,
      }),
    );
    void this.audit.log(me, 'therapy.grant', 'DonationApplication', a.id, { sessions: dto.sessions, groupAccess: dto.groupAccess });
    await this.notifications.notify(a.applicantId, 'You have a new update', undefined, '/my/support');
    return this.applicationExtras(a.id);
  }

  /** Grants and vouchers on one application, for staff. */
  async applicationExtras(applicationId: string) {
    const [grants, vouchers] = await Promise.all([
      this.grants.find({ where: { applicationId }, order: { createdAt: 'ASC' } }),
      this.vouchers.find({ where: { applicationId }, relations: { offer: true }, order: { createdAt: 'ASC' } }),
    ]);
    return {
      therapyGrants: grants.map((g) => ({
        id: g.id,
        sessionsGranted: g.sessionsGranted,
        sessionsUsed: g.sessionsUsed,
        groupAccess: g.groupAccess,
        note: g.note,
        createdAt: g.createdAt,
      })),
      vouchers: vouchers.map((v) => ({
        id: v.id,
        status: v.status,
        usedAt: v.usedAt,
        createdAt: v.createdAt,
        offer: { id: v.offer.id, title: v.offer.title, orgName: v.offer.orgName, category: v.offer.category, city: v.offer.city },
      })),
    };
  }

  async therapyStatus(userId: string) {
    const grants = await this.grants.find({ where: { userId } });
    return {
      sessionsLeft: grants.reduce((n, g) => n + Math.max(0, g.sessionsGranted - g.sessionsUsed), 0),
      groupAccess: grants.some((g) => g.groupAccess),
    };
  }

  async hasGroupAccess(userId: string) {
    return (await this.therapyStatus(userId)).groupAccess;
  }

  /** Uses one free session; throws when none are left. */
  async consumeSession(userId: string, em: EntityManager) {
    const grant = await em
      .getRepository(TherapyGrant)
      .createQueryBuilder('g')
      .setLock('pessimistic_write')
      .where('g.userId = :userId', { userId })
      .andWhere('g.sessionsUsed < g.sessionsGranted')
      .orderBy('g.createdAt', 'ASC')
      .getOne();
    if (!grant) throw new BadRequestException('You have no free sessions left. You can apply for more in My space → Support.');
    grant.sessionsUsed += 1;
    await em.save(grant);
  }

  /** Gives a free session back (when a free booking is cancelled). */
  async refundSession(userId: string) {
    const grant = await this.grants
      .createQueryBuilder('g')
      .where('g.userId = :userId', { userId })
      .andWhere('g.sessionsUsed > 0')
      .orderBy('g.createdAt', 'DESC')
      .getOne();
    if (grant) {
      grant.sessionsUsed -= 1;
      await this.grants.save(grant);
    }
  }

  async mine(userId: string) {
    const [therapy, vouchers] = await Promise.all([
      this.therapyStatus(userId),
      this.vouchers.find({ where: { userId, status: In(['ISSUED', 'USED']) }, relations: { offer: true }, order: { createdAt: 'DESC' } }),
    ]);
    return {
      therapy,
      vouchers: vouchers.map((v) => ({
        id: v.id,
        code: v.code,
        status: v.status,
        usedAt: v.usedAt,
        createdAt: v.createdAt,
        offer: {
          title: v.offer.title,
          orgName: v.offer.orgName,
          category: v.offer.category,
          description: v.offer.description,
          city: v.offer.city,
          // Shelter locations stay private: staff arrange a safe meeting point.
          address: v.offer.category === 'SHELTER' ? null : v.offer.address,
          validUntil: v.offer.validUntil,
        },
      })),
    };
  }

  // ================================================================ therapy fund

  /** Money for therapy: confirmed gifts for therapy, minus payouts and sessions already booked on it. */
  async therapyFundAvailable() {
    const [row] = await this.db.query(
      `SELECT
         COALESCE(SUM(CASE WHEN direction = 'IN'  AND status = 'CONFIRMED' THEN amount END), 0)::float AS received,
         COALESCE(SUM(CASE WHEN direction = 'OUT' AND status IN ('CONFIRMED','PENDING') THEN amount END), 0)::float AS spent
       FROM fund_transactions WHERE purpose = 'THERAPY'`,
    );
    const [reserved] = await this.db.query(
      `SELECT COALESCE(SUM("fundAmount"), 0)::float AS total FROM bookings WHERE payment = 'THERAPY_FUND' AND status = 'BOOKED'`,
    );
    return { received: row.received, spent: row.spent, reserved: reserved.total, available: row.received - row.spent - reserved.total };
  }

  /** After a fund-paid session: a payout to the therapist, for the donation officer to confirm. */
  async recordTherapyPayout(bookingId: string, amount: number, therapistName: string) {
    if (amount <= 0) return;
    await this.txs.save(
      this.txs.create({
        direction: FundDirection.OUT,
        amount,
        purpose: 'THERAPY',
        status: FundTxStatus.PENDING,
        method: 'THERAPY_SESSION',
        reference: `Session with ${therapistName} (${bookingId.slice(0, 8)})`,
      }),
    );
  }

  // ================================================================ public impact page

  async impact() {
    const from = monthStart();
    const [sessions] = await this.db.query(
      `SELECT
         COUNT(*) FILTER (WHERE payment = 'DONATED_TIME')::int AS "donatedTime",
         COUNT(*) FILTER (WHERE payment = 'THERAPY_FUND')::int AS "therapyFund"
       FROM bookings WHERE payment <> 'PAID' AND status <> 'CANCELLED' AND "createdAt" >= $1`,
      [from],
    );
    const voucherRows: { category: string; issued: number; used: number }[] = await this.db.query(
      `SELECT o.category,
              COUNT(*) FILTER (WHERE v.status IN ('ISSUED','USED'))::int AS issued,
              COUNT(*) FILTER (WHERE v.status = 'USED')::int AS used
         FROM help_vouchers v JOIN service_offers o ON o.id = v."offerId"
        WHERE v."createdAt" >= $1
        GROUP BY o.category`,
      [from],
    );
    const moneyRows: { purpose: string; total: number }[] = await this.db.query(
      `SELECT purpose, COALESCE(SUM(amount), 0)::float AS total
         FROM fund_transactions WHERE direction = 'IN' AND status = 'CONFIRMED' AND "createdAt" >= $1
        GROUP BY purpose`,
      [from],
    );
    const activeOffers = await this.offers.count({ where: { status: 'APPROVED' } });
    const fund = await this.therapyFundAvailable();
    return {
      month: from.toISOString(),
      freeTherapySessions: { donatedTime: sessions.donatedTime, therapyFund: sessions.therapyFund },
      vouchers: voucherRows,
      moneyByPurpose: moneyRows,
      activeOffers,
      therapyFundBalance: Math.max(0, fund.received - fund.spent),
    };
  }
}
