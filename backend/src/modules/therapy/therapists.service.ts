import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThan, Repository } from 'typeorm';
import { AuthUser } from '../../common/decorators';
import { ApplicationStatus, Role } from '../../common/enums';
import { NotificationsService } from '../notifications/notifications.service';
import { StorageService } from '../storage/storage.service';
import { UsersService } from '../users/users.service';
import { CreateSlotsDto, TherapistApplicationDto, TherapistQueryDto, UpdateTherapistProfileDto } from './therapy.dto';
import { AvailabilitySlot, TherapistProfile } from './therapy.entities';

export function toPublicTherapist(p: TherapistProfile) {
  return {
    id: p.id,
    displayName: p.displayName,
    bio: p.bio,
    specialties: p.specialties,
    languages: p.languages,
    gender: p.gender,
    pricePerSession: p.pricePerSession,
    offersFreeSessions: p.offersFreeSessions,
    donatedSessionsPerMonth: p.donatedSessionsPerMonth,
    modes: p.modes,
    sessionTypes: p.sessionTypes,
    region: p.region,
    city: p.city,
    verified: p.status === ApplicationStatus.APPROVED,
  };
}

@Injectable()
export class TherapistsService {
  constructor(
    @InjectRepository(TherapistProfile) private readonly profiles: Repository<TherapistProfile>,
    @InjectRepository(AvailabilitySlot) private readonly slots: Repository<AvailabilitySlot>,
    private readonly storage: StorageService,
    private readonly users: UsersService,
    private readonly notifications: NotificationsService,
  ) {}

  // ------------------------------------------------------------ public browse

  async browse(q: TherapistQueryDto) {
    const qb = this.profiles
      .createQueryBuilder('p')
      .where('p.status = :approved', { approved: ApplicationStatus.APPROVED })
      .orderBy('p.offersFreeSessions', 'DESC')
      .addOrderBy('p.displayName', 'ASC');
    if (q.specialty) qb.andWhere(`array_to_string(p.specialties, ' ') ILIKE :sp`, { sp: `%${q.specialty}%` });
    if (q.language) qb.andWhere(':lang = ANY(p.languages)', { lang: q.language });
    if (q.gender) qb.andWhere('p.gender = :gender', { gender: q.gender });
    if (q.mode) qb.andWhere(':mode = ANY(p.modes)', { mode: q.mode });
    if (q.maxPrice !== undefined) qb.andWhere('(p.pricePerSession <= :mp OR p.offersFreeSessions = true)', { mp: q.maxPrice });
    if (q.freeOnly) qb.andWhere('(p.donatedSessionsPerMonth > 0 OR p.pricePerSession = 0)');
    const list = await qb.getMany();
    const next = await this.nextFreeSlots(list.map((p) => p.id));
    return list.map((p) => ({ ...toPublicTherapist(p), nextAvailable: next.get(p.id) ?? null }));
  }

  private async nextFreeSlots(ids: string[]) {
    const map = new Map<string, Date>();
    if (!ids.length) return map;
    const rows = await this.slots
      .createQueryBuilder('s')
      .select('s.therapistId', 'therapistId')
      .addSelect('MIN(s.startsAt)', 'next')
      .where('s.therapistId IN (:...ids)', { ids })
      .andWhere('s.isBooked = false')
      .andWhere('s.startsAt > NOW()')
      .groupBy('s.therapistId')
      .getRawMany<{ therapistId: string; next: Date }>();
    for (const r of rows) map.set(r.therapistId, r.next);
    return map;
  }

  async publicProfile(id: string) {
    const p = await this.profiles.findOne({ where: { id, status: ApplicationStatus.APPROVED } });
    if (!p) throw new NotFoundException('Therapist not found.');
    const until = new Date(Date.now() + 45 * 86_400_000);
    const slots = await this.slots
      .createQueryBuilder('s')
      .where('s.therapistId = :id', { id })
      .andWhere('s.isBooked = false')
      .andWhere('s.startsAt > NOW()')
      .andWhere('s.startsAt < :until', { until })
      .orderBy('s.startsAt', 'ASC')
      .getMany();
    const [row] = await this.profiles.query(
      `SELECT COUNT(*)::int AS n FROM bookings
        WHERE "therapistId" = $1 AND payment = 'DONATED_TIME' AND status <> 'CANCELLED'
          AND "createdAt" >= date_trunc('month', now())`,
      [p.id],
    );
    return {
      ...toPublicTherapist(p),
      donatedLeftThisMonth: Math.max(0, p.donatedSessionsPerMonth - row.n),
      slots: slots.map((s) => ({ id: s.id, startsAt: s.startsAt, endsAt: s.endsAt, mode: s.mode })),
    };
  }

  // ------------------------------------------------------------ application

  async apply(me: AuthUser, dto: TherapistApplicationDto) {
    const existing = await this.profiles.findOne({ where: { userId: me.id } });
    if (existing) throw new ConflictException('You have already applied. You can update your application.');
    return this.profiles.save(this.profiles.create({ ...dto, userId: me.id, status: ApplicationStatus.PENDING }));
  }

  async myProfile(me: AuthUser) {
    const p = await this.profiles.findOne({ where: { userId: me.id } });
    if (!p) throw new NotFoundException('You have not applied as a therapist yet.');
    return p;
  }

  async approvedProfileOf(me: AuthUser) {
    const p = await this.myProfile(me);
    if (p.status !== ApplicationStatus.APPROVED) throw new BadRequestException('Your application has not been approved yet.');
    return p;
  }

  async updateMine(me: AuthUser, dto: UpdateTherapistProfileDto) {
    const p = await this.myProfile(me);
    const { licenseNumber, ...rest } = dto;
    Object.assign(p, rest);
    // A changed license number needs to be checked again.
    if (licenseNumber && licenseNumber !== p.licenseNumber) {
      p.licenseNumber = licenseNumber;
      if (p.status === ApplicationStatus.APPROVED) p.status = ApplicationStatus.PENDING;
    }
    if (p.status === ApplicationStatus.REJECTED) p.status = ApplicationStatus.PENDING;
    return this.profiles.save(p);
  }

  async uploadDocument(me: AuthUser, kind: 'license' | 'id', file: Express.Multer.File | undefined) {
    const p = await this.myProfile(me);
    const stored = await this.storage.save(file as Express.Multer.File);
    const field = kind === 'license' ? 'licenseDocKey' : 'idDocKey';
    const old = p[field];
    p[field] = stored.storageKey;
    await this.profiles.save(p);
    if (old) await this.storage.remove(old);
    return p;
  }

  // ------------------------------------------------------------ review (therapist manager)

  listApplications(status?: ApplicationStatus) {
    return this.profiles.find({ where: status ? { status } : {}, order: { createdAt: 'DESC' } });
  }

  async readDocument(id: string, kind: 'license' | 'id') {
    const p = await this.profiles.findOne({ where: { id } });
    if (!p) throw new NotFoundException('Application not found.');
    const key = kind === 'license' ? p.licenseDocKey : p.idDocKey;
    if (!key) throw new NotFoundException('No document uploaded.');
    return this.storage.read(key);
  }

  async review(id: string, approve: boolean, me: AuthUser, note?: string) {
    const p = await this.profiles.findOne({ where: { id } });
    if (!p) throw new NotFoundException('Application not found.');
    if (approve && (!p.licenseDocKey || !p.idDocKey)) {
      throw new BadRequestException('The license and ID documents must be uploaded before approval.');
    }
    if (!approve && !note) throw new BadRequestException('Please give a reason for rejecting.');
    p.status = approve ? ApplicationStatus.APPROVED : ApplicationStatus.REJECTED;
    p.reviewNote = note ?? null;
    p.reviewedById = me.id;
    p.reviewedAt = new Date();
    await this.profiles.save(p);
    if (approve) await this.users.addRole(p.userId, Role.THERAPIST);
    await this.notifications.notify(p.userId, 'Your application was reviewed', undefined, '/therapist');
    return p;
  }

  // ------------------------------------------------------------ slots

  async mySlots(me: AuthUser) {
    const p = await this.approvedProfileOf(me);
    return this.slots.find({
      where: { therapistId: p.id, startsAt: MoreThan(new Date(Date.now() - 86_400_000)) },
      order: { startsAt: 'ASC' },
    });
  }

  async addSlots(me: AuthUser, dto: CreateSlotsDto) {
    const p = await this.approvedProfileOf(me);
    const rows = dto.slots.map((s) => {
      const startsAt = new Date(s.startsAt);
      const endsAt = new Date(s.endsAt);
      if (endsAt <= startsAt) throw new BadRequestException('A slot must end after it starts.');
      if (startsAt < new Date()) throw new BadRequestException('Slots must be in the future.');
      if (endsAt.getTime() - startsAt.getTime() > 4 * 3600_000) throw new BadRequestException('A slot can be at most 4 hours.');
      if (!p.modes.includes(s.mode)) throw new BadRequestException('Add this session mode to your profile first.');
      return this.slots.create({ therapistId: p.id, startsAt, endsAt, mode: s.mode });
    });
    try {
      return await this.slots.save(rows);
    } catch {
      throw new ConflictException('You already have a slot starting at one of those times.');
    }
  }

  async removeSlot(me: AuthUser, slotId: string) {
    const p = await this.approvedProfileOf(me);
    const slot = await this.slots.findOne({ where: { id: slotId, therapistId: p.id } });
    if (!slot) throw new NotFoundException('Slot not found.');
    if (slot.isBooked) throw new BadRequestException('This slot is booked. Cancel the booking first.');
    await this.slots.delete(slot.id);
    return { ok: true };
  }

  byIds(ids: string[]) {
    return ids.length ? this.profiles.find({ where: { id: In(ids) } }) : Promise.resolve([]);
  }
}
