import { Column, Entity, Index, JoinColumn, ManyToOne, Relation } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { encryptedText } from '../../common/crypto/field-crypto';

/** What kind of help an offer or a voucher is for. */
export const HELP_CATEGORIES = ['THERAPY', 'MEDICAL', 'SHELTER', 'LEGAL', 'OTHER'] as const;
export type HelpCategory = (typeof HELP_CATEGORIES)[number];

export const ORG_TYPES = ['THERAPIST', 'HOSPITAL', 'CLINIC', 'SHELTER', 'LAWYER', 'NGO', 'COMPANY', 'OTHER'] as const;
export type OrgType = (typeof ORG_TYPES)[number];

export type OfferStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAUSED' | 'ENDED';

/**
 * A service an organisation donates, e.g. "10 free medical check-ups a month".
 * Sent through a public form without an account; live only after an admin checks it.
 * The organisation manages it through a private link (only its hash is stored).
 */
@Entity('service_offers')
export class ServiceOffer extends BaseEntity {
  @Column({ type: 'varchar', length: 160 })
  orgName: string;

  @Column({ type: 'varchar', length: 20 })
  orgType: OrgType;

  @Index()
  @Column({ type: 'varchar', length: 20 })
  category: HelpCategory;

  /** Short public line, e.g. "Free medical check-up". */
  @Column({ type: 'varchar', length: 160 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  /** How many can be given (per month, or in total). */
  @Column({ type: 'int' })
  quantity: number;

  @Column({ type: 'varchar', length: 10, default: 'MONTH' })
  period: 'MONTH' | 'TOTAL';

  @Column({ type: 'date', nullable: true })
  validUntil: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  region: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  city: string | null;

  /** Where to go with the voucher. For shelters this stays private: staff arrange a safe meeting point. */
  @Column({ type: 'text', nullable: true, transformer: encryptedText })
  address: string | null;

  /** For staff only: never shown to survivors or in public. */
  @Column({ type: 'text', transformer: encryptedText })
  contactName: string;

  @Column({ type: 'text', transformer: encryptedText })
  contactPhone: string;

  @Column({ type: 'text', nullable: true, transformer: encryptedText })
  contactEmail: string | null;

  @Index()
  @Column({ type: 'varchar', length: 12, default: 'PENDING' })
  status: OfferStatus;

  /** SHA-256 of the private management link's token. */
  @Index({ unique: true, where: '"manageTokenHash" IS NOT NULL' })
  @Column({ type: 'varchar', length: 64, nullable: true })
  manageTokenHash: string | null;

  @Column({ type: 'uuid', nullable: true })
  reviewedById: string | null;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  reviewNote: string | null;
}

/**
 * A donated service given to one survivor. She shows the code at the provider,
 * who confirms it. The provider never sees who she is beyond the code and a nickname.
 */
@Entity('help_vouchers')
export class Voucher extends BaseEntity {
  @Index()
  @Column({ type: 'uuid' })
  offerId: string;

  @ManyToOne(() => ServiceOffer, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'offerId' })
  offer: Relation<ServiceOffer>;

  @Index()
  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'uuid', nullable: true })
  applicationId: string | null;

  /** Shown to the survivor only. */
  @Column({ type: 'text', transformer: encryptedText })
  code: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 64 })
  codeHash: string;

  /** What the provider sees instead of a name. */
  @Column({ type: 'varchar', length: 40 })
  nickname: string;

  @Index()
  @Column({ type: 'varchar', length: 12, default: 'ISSUED' })
  status: 'ISSUED' | 'USED' | 'CANCELLED';

  @Column({ type: 'timestamptz', nullable: true })
  usedAt: Date | null;

  @Column({ type: 'uuid', nullable: true })
  issuedById: string | null;
}

/** Free therapy given to a survivor by an admin: a number of 1-to-1 sessions and/or free group therapy. */
@Entity('therapy_grants')
export class TherapyGrant extends BaseEntity {
  @Index()
  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'uuid', nullable: true })
  applicationId: string | null;

  @Column({ type: 'int', default: 0 })
  sessionsGranted: number;

  @Column({ type: 'int', default: 0 })
  sessionsUsed: number;

  @Column({ type: 'boolean', default: false })
  groupAccess: boolean;

  @Column({ type: 'uuid', nullable: true })
  grantedById: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  note: string | null;
}
