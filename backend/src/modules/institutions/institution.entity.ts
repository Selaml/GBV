import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { InstitutionType, ViolenceType } from '../../common/enums';

@Entity('institutions')
export class Institution extends BaseEntity {
  @Column({ type: 'varchar', length: 160 })
  name: string;

  @Index()
  @Column({ type: 'enum', enum: InstitutionType })
  type: InstitutionType;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'text', array: true, default: '{}' })
  services: string[];

  /** Types of violence this institution handles; used to suggest where to report. */
  @Column({ type: 'enum', enum: ViolenceType, array: true, default: '{}' })
  violenceTypes: ViolenceType[];

  @Index()
  @Column({ type: 'varchar', length: 80 })
  region: string;

  @Index()
  @Column({ type: 'varchar', length: 80 })
  city: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  address: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  phone: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  hotline: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  email: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  website: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  workingHours: string | null;

  @Column({ type: 'text', array: true, default: '{}' })
  languages: string[];

  /** Shown to survivors before they choose: what happens after they report here, step by step. */
  @Column({ type: 'text', array: true, default: '{}' })
  afterReportSteps: string[];

  /** e.g. "Free" or "Free; some legal services have a small fee". */
  @Column({ type: 'varchar', length: 120, nullable: true })
  cost: string | null;

  /** Lower number = suggested first. */
  @Column({ type: 'int', default: 100 })
  priority: number;

  /** True when the institution has joined the platform and can receive reports online. */
  @Column({ type: 'boolean', default: false })
  acceptsReports: boolean;

  /** Agreed number of days to open a new report before an alert is raised. */
  @Column({ type: 'int', default: 3 })
  responseTimeDays: number;

  @Column({ type: 'boolean', default: false })
  isVerified: boolean;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  lastCheckedAt: Date | null;
}
