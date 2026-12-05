import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { CommentStatus, ContentTarget, PostStatus } from '../../common/enums';

export interface ModerationFlag {
  type: 'ABUSIVE_WORD' | 'PHONE' | 'EMAIL' | 'LINK' | 'AI_ABUSE' | 'AI_PERSONAL_INFO';
  detail: string;
}

@Entity('posts')
export class Post extends BaseEntity {
  @Index()
  @Column({ type: 'uuid' })
  authorId: string;

  @Column({ type: 'varchar', length: 160 })
  title: string;

  @Column({ type: 'text' })
  body: string;

  @Column({ type: 'boolean', default: true })
  anonymous: boolean;

  @Column({ type: 'varchar', length: 5, default: 'en' })
  language: string;

  @Index()
  @Column({ type: 'enum', enum: PostStatus, default: PostStatus.PENDING })
  status: PostStatus;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  flags: ModerationFlag[];

  @Column({ type: 'uuid', nullable: true })
  moderatorId: string | null;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  moderationNote: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  publishedAt: Date | null;
}

@Entity('comments')
export class Comment extends BaseEntity {
  @Index()
  @Column({ type: 'uuid' })
  postId: string;

  @Index()
  @Column({ type: 'uuid', nullable: true })
  parentId: string | null;

  @Index()
  @Column({ type: 'uuid' })
  authorId: string;

  @Column({ type: 'boolean', default: false })
  anonymous: boolean;

  @Column({ type: 'text' })
  body: string;

  @Index()
  @Column({ type: 'enum', enum: CommentStatus, default: CommentStatus.VISIBLE })
  status: CommentStatus;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  flags: ModerationFlag[];
}

@Entity('content_reports')
export class ContentReport extends BaseEntity {
  @Column({ type: 'enum', enum: ContentTarget })
  targetType: ContentTarget;

  @Index()
  @Column({ type: 'uuid' })
  targetId: string;

  @Column({ type: 'uuid' })
  reporterId: string;

  @Column({ type: 'varchar', length: 500 })
  reason: string;

  @Index()
  @Column({ type: 'boolean', default: false })
  resolved: boolean;

  @Column({ type: 'varchar', length: 300, nullable: true })
  resolution: string | null;
}

@Entity('user_blocks')
@Index(['blockerId', 'blockedId'], { unique: true })
export class UserBlock extends BaseEntity {
  @Index()
  @Column({ type: 'uuid' })
  blockerId: string;

  @Column({ type: 'uuid' })
  blockedId: string;
}

@Entity('banned_words')
@Index(['word', 'language'], { unique: true })
export class BannedWord extends BaseEntity {
  @Column({ type: 'varchar', length: 80 })
  word: string;

  @Column({ type: 'varchar', length: 5, default: 'en' })
  language: string;
}
