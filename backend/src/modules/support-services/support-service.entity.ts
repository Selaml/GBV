import { Column, Entity, Index } from 'typeorm';
import { BaseEntity, numericTransformer } from '../../common/base.entity';
import { SupportServiceType } from '../../common/enums';

/** Hospitals, shelters, legal aid and counselling centres. */
@Entity('support_services')
export class SupportService extends BaseEntity {
  @Index()
  @Column({ type: 'enum', enum: SupportServiceType })
  type: SupportServiceType;

  @Column({ type: 'varchar', length: 160 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Index()
  @Column({ type: 'varchar', length: 80 })
  region: string;

  @Index()
  @Column({ type: 'varchar', length: 80 })
  city: string;

  /** Never shown publicly for shelters. */
  @Column({ type: 'varchar', length: 255, nullable: true })
  address: string | null;

  @Column({ type: 'numeric', precision: 9, scale: 6, nullable: true, transformer: numericTransformer })
  latitude: number | null;

  @Column({ type: 'numeric', precision: 9, scale: 6, nullable: true, transformer: numericTransformer })
  longitude: number | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  phone: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  openingHours: string | null;

  /** Hospital offers post-rape care (PEP, emergency contraception, forensic exam). */
  @Column({ type: 'boolean', default: false })
  postRapeCare: boolean;

  @Column({ type: 'boolean', default: false })
  isFree: boolean;

  @Column({ type: 'text', array: true, default: '{}' })
  services: string[];

  @Column({ type: 'text', array: true, default: '{}' })
  languages: string[];

  @Column({ type: 'boolean', default: false })
  isVerified: boolean;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  lastCheckedAt: Date | null;
}
