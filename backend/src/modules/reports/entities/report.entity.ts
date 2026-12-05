import { Column, Entity, Index, OneToMany, Relation } from 'typeorm';
import { BaseEntity } from '../../../common/base.entity';
import { encryptedText } from '../../../common/crypto/field-crypto';
import { ReportSource, ViolenceType } from '../../../common/enums';
import { ReportEvidence } from './report-evidence.entity';
import { ReportRecipient } from './report-recipient.entity';

@Entity('reports')
export class Report extends BaseEntity {
  @Column({ type: 'enum', enum: ReportSource })
  source: ReportSource;

  /** Account that owns the report (null for anonymous / assisted). */
  @Index()
  @Column({ type: 'uuid', nullable: true })
  ownerId: string | null;

  /** Admin representative who registered it in person. */
  @Index()
  @Column({ type: 'uuid', nullable: true })
  assistedById: string | null;

  /** SHA-256 of the reference code. The code itself is never stored. */
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 64 })
  referenceHash: string;

  @Column({ type: 'enum', enum: ViolenceType, nullable: true })
  violenceType: ViolenceType | null;

  @Column({ type: 'date', nullable: true })
  incidentDate: string | null;

  /** Rough location: region and city stay plain for routing and anonymous statistics. */
  @Column({ type: 'varchar', length: 80, nullable: true })
  region: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  city: string | null;

  @Column({ type: 'text', nullable: true, transformer: encryptedText })
  locationDetail: string | null;

  @Column({ type: 'text', nullable: true, transformer: encryptedText })
  description: string | null;

  @Column({ type: 'text', nullable: true, transformer: encryptedText })
  perpetratorDetails: string | null;

  /** A safe way to reach the survivor, only if she chooses to give one. */
  @Column({ type: 'text', nullable: true, transformer: encryptedText })
  contactInfo: string | null;

  @Column({ type: 'boolean', default: false })
  involvesMinor: boolean;

  /** Assisted reports: what the survivor agreed to, in the representative's words. */
  @Column({ type: 'text', nullable: true, transformer: encryptedText })
  consentStatement: string | null;

  @Column({ type: 'boolean', default: true })
  isDraft: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  submittedAt: Date | null;

  /** Hash of the normalised description, for duplicate detection. */
  @Index()
  @Column({ type: 'varchar', length: 64, nullable: true })
  contentHash: string | null;

  @OneToMany(() => ReportRecipient, (r) => r.report)
  recipients: Relation<ReportRecipient[]>;

  @OneToMany(() => ReportEvidence, (e) => e.report)
  evidence: Relation<ReportEvidence[]>;
}
