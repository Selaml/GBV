import { Column, Entity, Index, JoinColumn, ManyToOne, Relation } from 'typeorm';
import { BaseEntity } from '../../../common/base.entity';
import { encryptedText } from '../../../common/crypto/field-crypto';
import { MeetingPlace, MeetingStatus, MessageSender } from '../../../common/enums';
import { ReportRecipient } from './report-recipient.entity';

/**
 * A proposed meeting or phone call between the survivor and the institution
 * handling her report. Either side proposes; only the other side can accept.
 */
@Entity('report_meetings')
export class ReportMeeting extends BaseEntity {
  @Index()
  @Column({ type: 'uuid' })
  recipientId: string;

  @ManyToOne(() => ReportRecipient, (r) => r.meetings, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'recipientId' })
  recipient: Relation<ReportRecipient>;

  @Column({ type: 'enum', enum: MessageSender })
  proposedBy: MessageSender;

  @Column({ type: 'timestamptz' })
  startsAt: Date;

  @Column({ type: 'enum', enum: MeetingPlace })
  place: MeetingPlace;

  /** Address or meeting point, when the place is not the institution's office. */
  @Column({ type: 'text', nullable: true, transformer: encryptedText })
  placeDetail: string | null;

  @Column({ type: 'text', nullable: true, transformer: encryptedText })
  note: string | null;

  @Index()
  @Column({ type: 'enum', enum: MeetingStatus, default: MeetingStatus.PROPOSED })
  status: MeetingStatus;

  @Column({ type: 'timestamptz', nullable: true })
  respondedAt: Date | null;

  @Column({ type: 'uuid', nullable: true })
  actorId: string | null;
}
