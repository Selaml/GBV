import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { DataSource, In, Repository } from 'typeorm';
import { generateCode, hashCode } from '../../common/crypto/field-crypto';
import { AuthUser } from '../../common/decorators';
import { BookingStatus, SessionType } from '../../common/enums';
import { HelpService } from '../help/help.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateBookingDto } from './therapy.dto';
import { AvailabilitySlot, Booking, TherapistProfile } from './therapy.entities';
import { TherapistsService } from './therapists.service';

const MAX_ACTIVE_BOOKINGS = 2;
/** Join window: 15 minutes before the start until the end. */
const JOIN_EARLY_MS = 15 * 60_000;

@Injectable()
export class BookingsService {
  constructor(
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    @InjectRepository(AvailabilitySlot) private readonly slots: Repository<AvailabilitySlot>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly therapists: TherapistsService,
    private readonly notifications: NotificationsService,
    private readonly config: ConfigService,
    private readonly help: HelpService,
  ) {}

  private view(b: Booking, forTherapist = false, therapist?: TherapistProfile) {
    const t = therapist ?? b.therapist;
    return {
      id: b.id,
      status: b.status,
      nickname: b.nickname,
      sessionType: b.sessionType,
      mode: b.mode,
      startsAt: b.slot?.startsAt,
      endsAt: b.slot?.endsAt,
      sharedNote: b.sharedNote,
      payment: b.payment,
      safeContact: forTherapist ? b.safeContact : undefined,
      cancelReason: b.cancelReason,
      therapist: t
        ? {
            id: t.id,
            displayName: t.displayName,
            practiceAddress: b.mode === 'IN_PERSON' ? t.practiceAddress : null,
            city: t.city,
          }
        : undefined,
      createdAt: b.createdAt,
    };
  }

  private async load(id: string) {
    const b = await this.bookings.findOne({ where: { id }, relations: { slot: true, therapist: true } });
    if (!b) throw new NotFoundException('Booking not found.');
    return b;
  }

  /** Only the account that booked can see or change a booking. */
  async findAccessible(id: string, me: AuthUser) {
    const b = await this.load(id);
    if (b.userId === me.id) return b;
    throw new NotFoundException('Booking not found.');
  }

  async create(dto: CreateBookingDto, user: AuthUser) {
    const active = await this.bookings.count({ where: { userId: user.id, status: BookingStatus.BOOKED } });
    if (active >= MAX_ACTIVE_BOOKINGS) {
      throw new BadRequestException(`You can have up to ${MAX_ACTIVE_BOOKINGS} upcoming sessions at a time.`);
    }

    // Kept for the database column; booking access is by account only.
    const bookingCode = generateCode();
    const saved = await this.dataSource.transaction(async (em) => {
      // Lock the slot row so two people cannot book the same time.
      const slot = await em
        .getRepository(AvailabilitySlot)
        .createQueryBuilder('s')
        .setLock('pessimistic_write')
        .where('s.id = :id', { id: dto.slotId })
        .getOne();
      if (!slot || slot.isBooked || slot.startsAt < new Date()) {
        throw new BadRequestException('That time is no longer available. Please pick another.');
      }
      const therapist = await em.getRepository(TherapistProfile).findOneOrFail({ where: { id: slot.therapistId } });

      // Free session: the therapist's donated time first, then the Therapy fund.
      let payment: Booking['payment'] = 'PAID';
      let fundAmount = 0;
      if (dto.useFreeSession) {
        const donatedUsed = await em
          .getRepository(Booking)
          .createQueryBuilder('b')
          .where('b.therapistId = :t', { t: therapist.id })
          .andWhere("b.payment = 'DONATED_TIME'")
          .andWhere('b.status <> :c', { c: BookingStatus.CANCELLED })
          .andWhere("b.createdAt >= date_trunc('month', now())")
          .getCount();
        if (therapist.pricePerSession <= 0 || donatedUsed < therapist.donatedSessionsPerMonth) {
          payment = 'DONATED_TIME';
        } else if ((await this.help.therapyFundAvailable()).available >= therapist.pricePerSession) {
          payment = 'THERAPY_FUND';
          fundAmount = therapist.pricePerSession;
        } else {
          throw new BadRequestException(
            'This therapist has no free sessions left this month, and the Therapy fund is empty for now. Try another therapist, or book a paid session.',
          );
        }
        await this.help.consumeSession(user.id, em);
      }
      slot.isBooked = true;
      await em.save(slot);
      return em.save(
        em.create(Booking, {
          slotId: slot.id,
          therapistId: slot.therapistId,
          userId: user.id,
          bookingCodeHash: hashCode(bookingCode),
          referenceHash: null,
          nickname: dto.nickname,
          sessionType: dto.sessionType ?? SessionType.VIDEO,
          mode: slot.mode,
          sharedNote: dto.note || null,
          safeContact: dto.safeContact || null,
          gbvConfirmed: dto.gbvConfirmed,
          roomId: randomUUID(),
          payment,
          fundAmount,
        }),
      );
    });
    const full = await this.load(saved.id);
    await this.notifications.notify(full.therapist.userId, 'New session booked', undefined, '/therapist/bookings');
    return { booking: this.view(full) };
  }

  async mine(me: AuthUser) {
    const list = await this.bookings.find({
      where: { userId: me.id },
      relations: { slot: true, therapist: true },
      order: { createdAt: 'DESC' },
    });
    return list.map((b) => this.view(b));
  }

  async get(id: string, me: AuthUser) {
    return this.view(await this.findAccessible(id, me));
  }

  private async release(b: Booking, status: BookingStatus, reason?: string) {
    await this.dataSource.transaction(async (em) => {
      await em.update(Booking, b.id, { status, cancelReason: reason ?? null });
      if (status === BookingStatus.CANCELLED) await em.update(AvailabilitySlot, b.slotId, { isBooked: false });
    });
  }

  async cancel(id: string, me: AuthUser, reason?: string) {
    const b = await this.findAccessible(id, me);
    if (b.status !== BookingStatus.BOOKED) throw new BadRequestException('This booking is not active.');
    await this.release(b, BookingStatus.CANCELLED, reason);
    if (b.payment !== 'PAID' && b.userId) await this.help.refundSession(b.userId);
    await this.notifications.notify(b.therapist.userId, 'A session was cancelled', undefined, '/therapist/bookings');
    return this.view(await this.load(id));
  }

  async reschedule(id: string, newSlotId: string, me: AuthUser) {
    const b = await this.findAccessible(id, me);
    if (b.status !== BookingStatus.BOOKED) throw new BadRequestException('This booking is not active.');
    await this.dataSource.transaction(async (em) => {
      const slot = await em
        .getRepository(AvailabilitySlot)
        .createQueryBuilder('s')
        .setLock('pessimistic_write')
        .where('s.id = :id', { id: newSlotId })
        .getOne();
      if (!slot || slot.isBooked || slot.startsAt < new Date() || slot.therapistId !== b.therapistId) {
        throw new BadRequestException('That time is not available. Please pick another time with the same therapist.');
      }
      slot.isBooked = true;
      await em.save(slot);
      await em.update(AvailabilitySlot, b.slotId, { isBooked: false });
      await em.update(Booking, b.id, { slotId: slot.id, mode: slot.mode });
    });
    await this.notifications.notify(b.therapist.userId, 'A session was moved', undefined, '/therapist/bookings');
    return this.view(await this.load(id));
  }

  /** Details needed to join an online session. */
  async joinInfo(id: string, me: AuthUser) {
    const b = await this.findAccessible(id, me);
    return this.joinDetails(b);
  }

  private joinDetails(b: Booking) {
    if (b.status !== BookingStatus.BOOKED) throw new BadRequestException('This booking is not active.');
    if (b.mode !== 'ONLINE') throw new BadRequestException('This is an in-person session.');
    const now = Date.now();
    const opensAt = b.slot.startsAt.getTime() - JOIN_EARLY_MS;
    if (now < opensAt) {
      throw new BadRequestException({ message: 'The session room opens 15 minutes before the start.', opensAt });
    }
    if (now > b.slot.endsAt.getTime()) throw new BadRequestException('This session has ended.');
    return {
      bookingId: b.id,
      sessionType: b.sessionType,
      startsAt: b.slot.startsAt,
      endsAt: b.slot.endsAt,
      iceServers: this.config.get('iceServers'),
    };
  }

  // ------------------------------------------------------------ therapist side

  async forTherapist(me: AuthUser) {
    const p = await this.therapists.approvedProfileOf(me);
    const list = await this.bookings.find({
      where: { therapistId: p.id, status: In([BookingStatus.BOOKED, BookingStatus.COMPLETED, BookingStatus.CANCELLED]) },
      relations: { slot: true },
      order: { slot: { startsAt: 'DESC' } },
      take: 200,
    });
    return list.map((b) => this.view(b, true, p));
  }

  private async therapistBooking(me: AuthUser, id: string) {
    const p = await this.therapists.approvedProfileOf(me);
    const b = await this.load(id);
    if (b.therapistId !== p.id) throw new ForbiddenException('Not your booking.');
    return b;
  }

  async therapistJoin(me: AuthUser, id: string) {
    return this.joinDetails(await this.therapistBooking(me, id));
  }

  async therapistComplete(me: AuthUser, id: string) {
    const b = await this.therapistBooking(me, id);
    if (b.status !== BookingStatus.BOOKED) throw new BadRequestException('This booking is not active.');
    await this.release(b, BookingStatus.COMPLETED);
    // Fund-paid session: a payout to the therapist, for the donation officer to confirm.
    if (b.payment === 'THERAPY_FUND') await this.help.recordTherapyPayout(b.id, b.fundAmount, b.therapist.displayName);
    return this.view(await this.load(id), true);
  }

  async therapistCancel(me: AuthUser, id: string, reason?: string) {
    const b = await this.therapistBooking(me, id);
    if (b.status !== BookingStatus.BOOKED) throw new BadRequestException('This booking is not active.');
    await this.release(b, BookingStatus.CANCELLED, reason ?? 'Cancelled by the therapist');
    if (b.payment !== 'PAID' && b.userId) await this.help.refundSession(b.userId);
    if (b.userId) await this.notifications.notify(b.userId, 'You have a new update', undefined, '/my/sessions');
    return this.view(await this.load(id), true);
  }

  /** Used by the session gateway to authorise a socket. */
  async authorizeSocket(bookingId: string, opts: { userId?: string }) {
    const b = await this.bookings.findOne({ where: { id: bookingId }, relations: { slot: true, therapist: true } });
    if (!b) return null;
    try {
      this.joinDetails(b);
    } catch {
      return null;
    }
    if (opts.userId && b.therapist.userId === opts.userId) return { booking: b, role: 'therapist' as const };
    if (opts.userId && b.userId === opts.userId) return { booking: b, role: 'client' as const };
    return null;
  }
}
