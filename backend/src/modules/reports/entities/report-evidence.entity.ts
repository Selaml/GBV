import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Relation } from 'typeorm';
import { encryptedText } from '../../../common/crypto/field-crypto';
import { Report } from './report.entity';

/** Evidence file. Bytes are encrypted on disk; sha256 of the original proves integrity. */
@Entity('report_evidence')
export class ReportEvidence {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'uuid' })
  reportId: string;

  @ManyToOne(() => Report, (r) => r.evidence, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'reportId' })
  report: Relation<Report>;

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

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
