import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { ContentStatus, ViolenceType } from '../../common/enums';

export interface GuidanceContent {
  title: string;
  summary: string;
  /** Time-sensitive steps, e.g. medical care within 72 hours. Shown first. */
  urgentSteps: string[];
  whatToDo: string[];
  whatNotToDo: string[];
  evidenceTips: string[];
  rights: string[];
  whoToContact: string;
}

/**
 * One article per (category, language). Editors work on `draft`; the public only
 * ever sees `published`, which changes only when a doctor or lawyer approves.
 */
@Entity('guidance_articles')
@Index(['category', 'language'], { unique: true })
export class GuidanceArticle extends BaseEntity {
  @Column({ type: 'enum', enum: ViolenceType })
  category: ViolenceType;

  @Column({ type: 'varchar', length: 5 })
  language: string;

  @Column({ type: 'jsonb' })
  draft: GuidanceContent;

  @Column({ type: 'jsonb', nullable: true })
  published: GuidanceContent | null;

  /** Status of the draft. */
  @Column({ type: 'enum', enum: ContentStatus, default: ContentStatus.DRAFT })
  status: ContentStatus;

  @Column({ type: 'uuid', nullable: true })
  lastEditorId: string | null;

  @Column({ type: 'uuid', nullable: true })
  reviewerId: string | null;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  reviewNote: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  publishedAt: Date | null;

  /** Shown publicly as "last reviewed" so readers know how current it is. */
  @Column({ type: 'timestamptz', nullable: true })
  lastReviewedAt: Date | null;

  @Column({ type: 'int', default: 0 })
  publishedVersion: number;
}
