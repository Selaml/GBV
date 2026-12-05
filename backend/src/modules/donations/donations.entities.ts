import { Column, Entity, Index, JoinColumn, ManyToOne, Relation } from 'typeorm';
import { BaseEntity, numericTransformer } from '../../common/base.entity';
import { encryptedText } from '../../common/crypto/field-crypto';
import { DonationCategory, DonationStatus, FundDirection, FundTxStatus } from '../../common/enums';

export interface Approval {
  officerId: string;
  at: string;
}

@Entity('donation_applications')
export class DonationApplication extends BaseEntity {
  @Index()
  @Column({ type: 'uuid' })
  applicantId: string;

  /** What she asks for: THERAPY, MEDICAL, SHELTER, LEGAL and/or MONEY. */
  @Column({ type: 'text', array: true, default: '{MONEY}' })
  needs: string[];

  /** Where she would like help, e.g. a city or area. */
  @Column({ type: 'varchar', length: 120, nullable: true })
  preferredArea: string | null;

  /** For money requests: what the money is for. */
  @Column({ type: 'enum', enum: DonationCategory })
  category: DonationCategory;

  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numericTransformer })
  amountRequested: number;

  @Column({ type: 'varchar', length: 3, default: 'ETB' })
  currency: string;

  @Column({ type: 'text', transformer: encryptedText })
  reason: string;

  /** Who should be paid, e.g. the hospital or landlord, so money goes to the service. */
  @Column({ type: 'text', nullable: true, transformer: encryptedText })
  payeeDetails: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  region: string | null;

  /** Linked report (by its reference code) — only to show "verified by institution". */
  @Column({ type: 'uuid', nullable: true })
  linkedReportId: string | null;

  @Column({ type: 'boolean', default: false })
  institutionVerified: boolean;

  @Index()
  @Column({ type: 'enum', enum: DonationStatus, default: DonationStatus.SUBMITTED })
  status: DonationStatus;

  @Index()
  @Column({ type: 'uuid', nullable: true })
  socialWorkerId: string | null;

  @Column({ type: 'text', nullable: true, transformer: encryptedText })
  socialWorkerNote: string | null;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  approvals: Approval[];

  @Column({ type: 'int', default: 1 })
  approvalsRequired: number;

  @Column({ type: 'numeric', precision: 12, scale: 2, nullable: true, transformer: numericTransformer })
  amountApproved: number | null;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  decisionReason: string | null;
}

@Entity('donation_documents')
export class DonationDocument extends BaseEntity {
  @Index()
  @Column({ type: 'uuid' })
  applicationId: string;

  @ManyToOne(() => DonationApplication, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'applicationId' })
  application: Relation<DonationApplication>;

  @Column({ type: 'text', transformer: encryptedText })
  originalName: string;

  @Column({ type: 'varchar', length: 100 })
  mimeType: string;

  @Column({ type: 'int' })
  size: number;

  @Column({ type: 'varchar', length: 64 })
  sha256: string;

  @Column({ type: 'uuid' })
  storageKey: string;
}

/** Every birr in and out of the central fund. */
@Entity('fund_transactions')
export class FundTransaction extends BaseEntity {
  @Column({ type: 'enum', enum: FundDirection })
  direction: FundDirection;

  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numericTransformer })
  amount: number;

  @Column({ type: 'varchar', length: 3, default: 'ETB' })
  currency: string;

  @Index()
  @Column({ type: 'enum', enum: FundTxStatus, default: FundTxStatus.PENDING })
  status: FundTxStatus;

  /** What the money is for: GENERAL (where most needed), THERAPY, MEDICAL, SHELTER, LEGAL, TRANSPORT, FOOD. */
  @Index()
  @Column({ type: 'varchar', length: 20, default: 'GENERAL' })
  purpose: string;

  /** e.g. Telebirr, CBE Birr, bank transfer, card — provider still to be decided. */
  @Column({ type: 'varchar', length: 40 })
  method: string;

  /** Payment reference from the provider or bank. */
  @Column({ type: 'varchar', length: 120, nullable: true })
  reference: string | null;

  /** Donor's display name, or null for anonymous. */
  @Column({ type: 'varchar', length: 80, nullable: true })
  donorName: string | null;

  @Column({ type: 'text', nullable: true, transformer: encryptedText })
  donorContact: string | null;

  @Column({ type: 'uuid', nullable: true })
  applicationId: string | null;

  @Column({ type: 'uuid', nullable: true })
  recordedById: string | null;
}
