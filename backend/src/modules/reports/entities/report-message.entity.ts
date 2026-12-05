import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Relation } from 'typeorm';
import { encryptedText } from '../../../common/crypto/field-crypto';
import { MessageSender } from '../../../common/enums';
import { ReportRecipient } from './report-recipient.entity';

/** Secure messages between the survivor and the institution handling her report. */
@Entity('report_messages')
export class ReportMessage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'uuid' })
  recipientId: string;

  @ManyToOne(() => ReportRecipient, (r) => r.messages, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'recipientId' })
  recipient: Relation<ReportRecipient>;

  @Column({ type: 'enum', enum: MessageSender })
  sender: MessageSender;

  /** May be empty when the message is only a file. */
  @Column({ type: 'text', transformer: encryptedText })
  body: string;

  /** Encrypted file in storage, when the message carries one. */
  @Column({ type: 'varchar', length: 64, nullable: true })
  attachmentKey: string | null;

  @Column({ type: 'text', nullable: true, transformer: encryptedText })
  attachmentName: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  attachmentMime: string | null;

  @Column({ type: 'int', nullable: true })
  attachmentSize: number | null;

  @Column({ type: 'uuid', nullable: true })
  authorId: string | null;

  /** When the other side first saw it ("seen" tick). */
  @Column({ type: 'timestamptz', nullable: true })
  readAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
