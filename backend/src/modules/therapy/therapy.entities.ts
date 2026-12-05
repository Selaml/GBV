import { Column, Entity, Index, JoinColumn, ManyToOne, Relation } from 'typeorm';
import { BaseEntity, numericTransformer } from '../../common/base.entity';
import { encryptedText } from '../../common/crypto/field-crypto';
import { ApplicationStatus, BookingStatus, MembershipStatus, SessionMode, SessionType } from '../../common/enums';

@Entity('therapist_profiles')
export class TherapistProfile extends BaseEntity {
  @Index({ unique: true })
  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'varchar', length: 80 })
  displayName: string;

  @Column({ type: 'text' })
  bio: string;

  @Column({ type: 'text', array: true, default: '{}' })
  specialties: string[];

  @Column({ type: 'text', array: true, default: '{}' })
  languages: string[];

  @Column({ type: 'varchar', length: 20 })
  gender: string;

  @Column({ type: 'numeric', precision: 10, scale: 2, default: 0, transformer: numericTransformer })
  pricePerSession: number;

  @Column({ type: 'boolean', default: false })
  offersFreeSessions: boolean;

  /** Sessions this therapist gives for free each month, as a donation. */
  @Column({ type: 'int', default: 0 })
  donatedSessionsPerMonth: number;

  @Column({ type: 'enum', enum: SessionMode, array: true, default: `{${SessionMode.ONLINE}}` })
  modes: SessionMode[];

  @Column({ type: 'enum', enum: SessionType, array: true, default: `{${SessionType.VIDEO},${SessionType.VOICE},${SessionType.MASKED}}` })
  sessionTypes: SessionType[];

  @Column({ type: 'varchar', length: 80, nullable: true })
  region: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  city: string | null;

  /** In-person practice address; shown only to people with a booking. */
  @Column({ type: 'text', nullable: true, transformer: encryptedText })
  practiceAddress: string | null;

  @Column({ type: 'text', transformer: encryptedText })
  licenseNumber: string;

  @Column({ type: 'uuid', nullable: true })
  licenseDocKey: string | null;

  @Column({ type: 'uuid', nullable: true })
  idDocKey: string | null;

  @Index()
  @Column({ type: 'enum', enum: ApplicationStatus, default: ApplicationStatus.PENDING })
  status: ApplicationStatus;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  reviewNote: string | null;

  @Column({ type: 'uuid', nullable: true })
  reviewedById: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  reviewedAt: Date | null;
}

@Entity('availability_slots')
@Index(['therapistId', 'startsAt'], { unique: true })
export class AvailabilitySlot extends BaseEntity {
  @Index()
  @Column({ type: 'uuid' })
  therapistId: string;

  @ManyToOne(() => TherapistProfile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'therapistId' })
  therapist: Relation<TherapistProfile>;

  @Index()
  @Column({ type: 'timestamptz' })
  startsAt: Date;

  @Column({ type: 'timestamptz' })
  endsAt: Date;

  @Column({ type: 'enum', enum: SessionMode, default: SessionMode.ONLINE })
  mode: SessionMode;

  @Column({ type: 'boolean', default: false })
  isBooked: boolean;
}

@Entity('bookings')
export class Booking extends BaseEntity {
  @Index()
  @Column({ type: 'uuid' })
  slotId: string;

  @ManyToOne(() => AvailabilitySlot, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'slotId' })
  slot: Relation<AvailabilitySlot>;

  @Index()
  @Column({ type: 'uuid' })
  therapistId: string;

  @ManyToOne(() => TherapistProfile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'therapistId' })
  therapist: Relation<TherapistProfile>;

  @Index()
  @Column({ type: 'uuid', nullable: true })
  userId: string | null;

  /** Anonymous users manage their booking with this code (hash only). */
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 64 })
  bookingCodeHash: string;

  /** Optional link to a report's reference code, only to limit active anonymous bookings. */
  @Index()
  @Column({ type: 'varchar', length: 64, nullable: true })
  referenceHash: string | null;

  @Column({ type: 'varchar', length: 40 })
  nickname: string;

  @Column({ type: 'enum', enum: SessionType })
  sessionType: SessionType;

  @Column({ type: 'enum', enum: SessionMode })
  mode: SessionMode;

  /** What she chooses to tell the therapist before the session. */
  @Column({ type: 'text', nullable: true, transformer: encryptedText })
  sharedNote: string | null;

  @Column({ type: 'text', nullable: true, transformer: encryptedText })
  safeContact: string | null;

  @Column({ type: 'boolean', default: true })
  gbvConfirmed: boolean;

  @Index()
  @Column({ type: 'enum', enum: BookingStatus, default: BookingStatus.BOOKED })
  status: BookingStatus;

  /** Who pays: PAID (the client pays the therapist), DONATED_TIME (therapist's donated session) or THERAPY_FUND (donations). */
  @Column({ type: 'varchar', length: 16, default: 'PAID' })
  payment: 'PAID' | 'DONATED_TIME' | 'THERAPY_FUND';

  /** Amount the Therapy fund pays the therapist for this session. */
  @Column({ type: 'numeric', precision: 10, scale: 2, default: 0, transformer: numericTransformer })
  fundAmount: number;

  @Column({ type: 'uuid' })
  roomId: string;

  @Column({ type: 'varchar', length: 300, nullable: true })
  cancelReason: string | null;
}

@Entity('support_groups')
export class SupportGroup extends BaseEntity {
  @Index()
  @Column({ type: 'uuid' })
  therapistId: string;

  @ManyToOne(() => TherapistProfile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'therapistId' })
  therapist: Relation<TherapistProfile>;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'varchar', length: 5, default: 'en' })
  language: string;

  @Column({ type: 'enum', enum: SessionMode, default: SessionMode.ONLINE })
  mode: SessionMode;

  /** e.g. "Every Tuesday, 18:00–19:30" */
  @Column({ type: 'varchar', length: 200 })
  schedule: string;

  /** Meeting link or place: shown to approved members only. */
  @Column({ type: 'text', nullable: true, transformer: encryptedText })
  meetingDetails: string | null;

  @Column({ type: 'int', default: 12 })
  capacity: number;

  /** Per session. Free for people an admin approved for free group therapy. */
  @Column({ type: 'numeric', precision: 10, scale: 2, default: 0, transformer: numericTransformer })
  pricePerSession: number;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;
}

@Entity('group_memberships')
@Index(['groupId', 'userId'], { unique: true })
export class GroupMembership extends BaseEntity {
  @Index()
  @Column({ type: 'uuid' })
  groupId: string;

  @ManyToOne(() => SupportGroup, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'groupId' })
  group: Relation<SupportGroup>;

  @Index()
  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'enum', enum: MembershipStatus, default: MembershipStatus.REQUESTED })
  status: MembershipStatus;

  @Column({ type: 'text', nullable: true, transformer: encryptedText })
  message: string | null;

  /** Joins for free (approved for free group therapy). */
  @Column({ type: 'boolean', default: false })
  freeAccess: boolean;
}

/** One live meeting of a support group, held as a secure group call on the site. */
@Entity('group_sessions')
@Index(['groupId', 'startsAt'])
export class GroupSession extends BaseEntity {
  @Column({ type: 'uuid' })
  groupId: string;

  @ManyToOne(() => SupportGroup, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'groupId' })
  group: Relation<SupportGroup>;

  @Column({ type: 'timestamptz' })
  startsAt: Date;

  @Column({ type: 'timestamptz' })
  endsAt: Date;

  /** SCHEDULED, CANCELLED or ENDED (the host ended it for everyone). */
  @Column({ type: 'varchar', length: 12, default: 'SCHEDULED' })
  status: 'SCHEDULED' | 'CANCELLED' | 'ENDED';
}
