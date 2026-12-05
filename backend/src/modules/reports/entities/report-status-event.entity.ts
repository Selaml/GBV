import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Relation } from 'typeorm';
import { encryptedText } from '../../../common/crypto/field-crypto';
import { ReportStatus } from '../../../common/enums';
import { ReportRecipient } from './report-recipient.entity';

/** Timeline entry shown to the survivor. */
@Entity('report_status_events')
export class ReportStatusEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'uuid' })
  recipientId: string;

  @ManyToOne(() => ReportRecipient, (r) => r.events, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'recipientId' })
  recipient: Relation<ReportRecipient>;

  @Column({ type: 'enum', enum: ReportStatus })
  status: ReportStatus;

  /** Visible to the survivor: next steps, dates. */
  @Column({ type: 'text', nullable: true, transformer: encryptedText })
  note: string | null;

  @Column({ type: 'uuid', nullable: true })
  actorId: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
