import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany, Relation } from 'typeorm';
import { BaseEntity } from '../../../common/base.entity';
import { encryptedJson, encryptedText } from '../../../common/crypto/field-crypto';
import { ContactMode, ReportStatus } from '../../../common/enums';
import { Institution } from '../../institutions/institution.entity';
import { ReportMeeting } from './report-meeting.entity';
import { ReportMessage } from './report-message.entity';
import { Report } from './report.entity';
import { ReportStatusEvent } from './report-status-event.entity';

/** What the survivor agreed to share with this institution. */
export interface ShareSettings {
  description: boolean;
  location: boolean;
  perpetrator: boolean;
  evidence: boolean;
  contact: boolean;
}

/** How the survivor can be reached safely. Shared with one institution, and can be taken back. */
export interface ContactCard {
  phone: string;
  mode: ContactMode;
  /** e.g. "Weekdays 10:00–12:00 only" */
  safeTimes: string | null;
  /** The caller says this so the survivor knows the call is real. */
  codeWord: string | null;
  /** What the caller should say if someone else answers. */
  ifSomeoneElseAnswers: string | null;
}

export const DEFAULT_SHARE: ShareSettings = {
  description: true,
  location: true,
  perpetrator: false,
  evidence: false,
  contact: false,
};

/** One report sent to one institution, with its own consent, status and messages. */
@Entity('report_recipients')
@Index(['reportId', 'institutionId'], { unique: true })
export class ReportRecipient extends BaseEntity {
  @Index()
  @Column({ type: 'uuid' })
  reportId: string;

  @ManyToOne(() => Report, (r) => r.recipients, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'reportId' })
  report: Relation<Report>;

  @Index()
  @Column({ type: 'uuid' })
  institutionId: string;

  @ManyToOne(() => Institution, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'institutionId' })
  institution: Relation<Institution>;

  @Column({ type: 'jsonb' })
  share: ShareSettings;

  /** When the survivor (or representative, on her behalf) confirmed consent. */
  @Column({ type: 'timestamptz' })
  consentAt: Date;

  @Index()
  @Column({ type: 'enum', enum: ReportStatus, default: ReportStatus.SUBMITTED })
  status: ReportStatus;

  @Column({ type: 'timestamptz', nullable: true })
  openedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  lastStatusAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  overdueAlertedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  followedUpAt: Date | null;

  @Column({ type: 'text', nullable: true, transformer: encryptedText })
  followUpNote: string | null;

  /** Encrypted. Null when not shared or taken back. */
  @Column({ type: 'text', nullable: true, transformer: encryptedJson })
  contactCard: ContactCard | null;

  @Column({ type: 'timestamptz', nullable: true })
  contactSharedAt: Date | null;

  @OneToMany(() => ReportStatusEvent, (e) => e.recipient)
  events: Relation<ReportStatusEvent[]>;

  @OneToMany(() => ReportMessage, (m) => m.recipient)
  messages: Relation<ReportMessage[]>;

  @OneToMany(() => ReportMeeting, (m) => m.recipient)
  meetings: Relation<ReportMeeting[]>;
}
