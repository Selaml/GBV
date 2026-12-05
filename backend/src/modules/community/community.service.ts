import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { AuthUser } from '../../common/decorators';
import { CommentStatus, ContentTarget, PostStatus, Role } from '../../common/enums';
import { Page, pageArgs, PageQueryDto } from '../../common/pagination';
import { NotificationsService } from '../notifications/notifications.service';
import { UsersService } from '../users/users.service';
import { BannedWord, Comment, ContentReport, Post, UserBlock } from './community.entities';
import { ModerationService } from './moderation.service';

export interface PostInput {
  title: string;
  body: string;
  anonymous: boolean;
  language: string;
}

@Injectable()
export class CommunityService {
  constructor(
    @InjectRepository(Post) private readonly posts: Repository<Post>,
    @InjectRepository(Comment) private readonly comments: Repository<Comment>,
    @InjectRepository(ContentReport) private readonly reports: Repository<ContentReport>,
    @InjectRepository(UserBlock) private readonly blocks: Repository<UserBlock>,
    @InjectRepository(BannedWord) private readonly words: Repository<BannedWord>,
    private readonly moderation: ModerationService,
    private readonly users: UsersService,
    private readonly notifications: NotificationsService,
  ) {}

  private async usernames(ids: string[]) {
    const unique = [...new Set(ids)];
    const users = await Promise.all(unique.map((id) => this.users.findById(id)));
    return new Map(unique.map((id, i) => [id, users[i]?.username ?? null]));
  }

  // ------------------------------------------------------------ public

  async listPublished(q: PageQueryDto & { language?: string }): Promise<Page<unknown>> {
    const { skip, take, page, limit } = pageArgs(q);
    const where: Record<string, unknown> = { status: PostStatus.PUBLISHED };
    if (q.language) where.language = q.language;
    const [items, total] = await this.posts.findAndCount({ where, order: { publishedAt: 'DESC' }, skip, take });
    const names = await this.usernames(items.filter((p) => !p.anonymous).map((p) => p.authorId));
    const counts = items.length
      ? await this.comments
          .createQueryBuilder('c')
          .select('c.postId', 'postId')
          .addSelect('COUNT(*)', 'n')
          .where('c.postId IN (:...ids)', { ids: items.map((p) => p.id) })
          .andWhere('c.status = :s', { s: CommentStatus.VISIBLE })
          .groupBy('c.postId')
          .getRawMany<{ postId: string; n: string }>()
      : [];
    return {
      items: items.map((p) => ({
        id: p.id,
        title: p.title,
        excerpt: p.body.slice(0, 280),
        author: p.anonymous ? null : names.get(p.authorId),
        language: p.language,
        publishedAt: p.publishedAt,
        comments: Number(counts.find((c) => c.postId === p.id)?.n ?? 0),
      })),
      total,
      page,
      limit,
    };
  }

  async getPublished(id: string, viewer?: AuthUser) {
    const p = await this.posts.findOne({ where: { id } });
    const isAuthor = viewer && p?.authorId === viewer.id;
    if (!p || (p.status !== PostStatus.PUBLISHED && !isAuthor)) throw new NotFoundException('Story not found.');
    const blocked = viewer
      ? (await this.blocks.find({ where: { blockerId: viewer.id } })).map((b) => b.blockedId)
      : [];
    const list = await this.comments.find({ where: { postId: id, status: CommentStatus.VISIBLE }, order: { createdAt: 'ASC' } });
    const visible = list.filter((c) => !blocked.includes(c.authorId));
    const names = await this.usernames(visible.filter((c) => !c.anonymous).map((c) => c.authorId));
    if (!p.anonymous) names.set(p.authorId, (await this.users.findById(p.authorId))?.username ?? null);
    return {
      id: p.id,
      title: p.title,
      body: p.body,
      status: p.status,
      author: p.anonymous ? null : names.get(p.authorId),
      language: p.language,
      publishedAt: p.publishedAt,
      isMine: !!isAuthor,
      comments: visible.map((c) => ({
        id: c.id,
        parentId: c.parentId,
        body: c.body,
        author: c.anonymous ? null : names.get(c.authorId),
        isMine: viewer?.id === c.authorId,
        createdAt: c.createdAt,
      })),
    };
  }

  // ------------------------------------------------------------ authors

  async createPost(me: AuthUser, input: PostInput) {
    const flags = await this.moderation.analyze(`${input.title}\n${input.body}`);
    const post = await this.posts.save(this.posts.create({ ...input, authorId: me.id, flags, status: PostStatus.PENDING }));
    const mods = await this.users.idsWithRole(Role.MODERATOR);
    await this.notifications.notify(mods, 'New story to review', undefined, '/staff/moderation');
    return { id: post.id, status: post.status };
  }

  async myPosts(me: AuthUser) {
    const list = await this.posts.find({ where: { authorId: me.id }, order: { createdAt: 'DESC' } });
    return list.map((p) => ({
      id: p.id,
      title: p.title,
      status: p.status,
      anonymous: p.anonymous,
      moderationNote: p.moderationNote,
      createdAt: p.createdAt,
      publishedAt: p.publishedAt,
    }));
  }

  async updatePost(me: AuthUser, id: string, input: PostInput) {
    const p = await this.posts.findOne({ where: { id, authorId: me.id } });
    if (!p) throw new NotFoundException('Story not found.');
    if (p.status === PostStatus.REMOVED) throw new BadRequestException('This story was removed by a moderator.');
    Object.assign(p, input);
    p.flags = await this.moderation.analyze(`${input.title}\n${input.body}`);
    p.status = PostStatus.PENDING; // every edit is reviewed again
    p.publishedAt = null;
    await this.posts.save(p);
    return { id: p.id, status: p.status };
  }

  async deletePost(me: AuthUser, id: string) {
    const p = await this.posts.findOne({ where: { id, authorId: me.id } });
    if (!p) throw new NotFoundException('Story not found.');
    await this.comments.delete({ postId: id });
    await this.posts.delete(id);
    return { ok: true };
  }

  async addComment(me: AuthUser, postId: string, body: string, anonymous: boolean, parentId?: string) {
    const p = await this.posts.findOne({ where: { id: postId, status: PostStatus.PUBLISHED } });
    if (!p) throw new NotFoundException('Story not found.');
    if (parentId) {
      const parent = await this.comments.findOne({ where: { id: parentId, postId } });
      if (!parent) throw new BadRequestException('The comment you replied to was not found.');
    }
    const flags = await this.moderation.analyze(body);
    const status = flags.length ? CommentStatus.PENDING : CommentStatus.VISIBLE;
    const c = await this.comments.save(
      this.comments.create({ postId, parentId: parentId ?? null, authorId: me.id, body, anonymous, flags, status }),
    );
    return { id: c.id, status: c.status, held: status === CommentStatus.PENDING };
  }

  async deleteComment(me: AuthUser, id: string) {
    const c = await this.comments.findOne({ where: { id, authorId: me.id } });
    if (!c) throw new NotFoundException('Comment not found.');
    await this.comments.update(c.id, { status: CommentStatus.REMOVED, body: '' });
    return { ok: true };
  }

  // ------------------------------------------------------------ reporting & blocking

  async reportContent(me: AuthUser, targetType: ContentTarget, targetId: string, reason: string) {
    const exists =
      targetType === ContentTarget.POST
        ? await this.posts.count({ where: { id: targetId } })
        : await this.comments.count({ where: { id: targetId } });
    if (!exists) throw new NotFoundException('Content not found.');
    await this.reports.save(this.reports.create({ targetType, targetId, reporterId: me.id, reason }));
    const mods = await this.users.idsWithRole(Role.MODERATOR);
    await this.notifications.notify(mods, 'Content was reported', undefined, '/staff/moderation');
    return { ok: true };
  }

  /** Block the author of a comment or story, without revealing who they are. */
  async block(me: AuthUser, targetType: ContentTarget, targetId: string) {
    const authorId =
      targetType === ContentTarget.POST
        ? (await this.posts.findOne({ where: { id: targetId } }))?.authorId
        : (await this.comments.findOne({ where: { id: targetId } }))?.authorId;
    if (!authorId) throw new NotFoundException('Content not found.');
    if (authorId === me.id) throw new BadRequestException('You cannot block yourself.');
    await this.blocks.upsert({ blockerId: me.id, blockedId: authorId }, ['blockerId', 'blockedId']);
    return { ok: true };
  }

  async myBlocks(me: AuthUser) {
    const list = await this.blocks.find({ where: { blockerId: me.id }, order: { createdAt: 'DESC' } });
    return list.map((b) => ({ id: b.id, createdAt: b.createdAt }));
  }

  async unblock(me: AuthUser, blockId: string) {
    await this.blocks.delete({ id: blockId, blockerId: me.id });
    return { ok: true };
  }

  // ------------------------------------------------------------ moderators

  async modPosts(status: PostStatus = PostStatus.PENDING) {
    const list = await this.posts.find({ where: { status }, order: { createdAt: 'ASC' }, take: 100 });
    const names = await this.usernames(list.map((p) => p.authorId));
    return list.map((p) => ({ ...p, authorUsername: names.get(p.authorId) }));
  }

  async decidePost(id: string, approve: boolean, me: AuthUser, note?: string) {
    const p = await this.posts.findOne({ where: { id } });
    if (!p) throw new NotFoundException('Story not found.');
    if (!approve && !note) throw new BadRequestException('Tell the author what needs to change.');
    p.status = approve ? PostStatus.PUBLISHED : PostStatus.REJECTED;
    p.publishedAt = approve ? new Date() : null;
    p.moderatorId = me.id;
    p.moderationNote = note ?? null;
    await this.posts.save(p);
    await this.notifications.notify(p.authorId, 'Your story was reviewed', undefined, '/my/stories');
    return p;
  }

  async removePost(id: string, me: AuthUser, note?: string) {
    const p = await this.posts.findOne({ where: { id } });
    if (!p) throw new NotFoundException('Story not found.');
    p.status = PostStatus.REMOVED;
    p.moderatorId = me.id;
    p.moderationNote = note ?? 'Removed by a moderator';
    return this.posts.save(p);
  }

  async modComments(status: CommentStatus = CommentStatus.PENDING) {
    const list = await this.comments.find({ where: { status }, order: { createdAt: 'ASC' }, take: 200 });
    const names = await this.usernames(list.map((c) => c.authorId));
    return list.map((c) => ({ ...c, authorUsername: names.get(c.authorId) }));
  }

  async decideComment(id: string, approve: boolean) {
    const c = await this.comments.findOne({ where: { id } });
    if (!c) throw new NotFoundException('Comment not found.');
    c.status = approve ? CommentStatus.VISIBLE : CommentStatus.REMOVED;
    return this.comments.save(c);
  }

  async openReports() {
    const list = await this.reports.find({ where: { resolved: false }, order: { createdAt: 'ASC' } });
    const postIds = list.filter((r) => r.targetType === ContentTarget.POST).map((r) => r.targetId);
    const commentIds = list.filter((r) => r.targetType === ContentTarget.COMMENT).map((r) => r.targetId);
    const [posts, comments] = await Promise.all([
      postIds.length ? this.posts.find({ where: { id: In(postIds) } }) : [],
      commentIds.length ? this.comments.find({ where: { id: In(commentIds) } }) : [],
    ]);
    return list.map((r) => {
      const target =
        r.targetType === ContentTarget.POST ? posts.find((p) => p.id === r.targetId) : comments.find((c) => c.id === r.targetId);
      return {
        id: r.id,
        targetType: r.targetType,
        targetId: r.targetId,
        reason: r.reason,
        createdAt: r.createdAt,
        content: target ? ('title' in target ? `${target.title}\n\n${target.body}` : target.body) : '(deleted)',
        authorId: target?.authorId ?? null,
      };
    });
  }

  async resolveReport(id: string, action: 'dismiss' | 'remove', me: AuthUser) {
    const r = await this.reports.findOne({ where: { id } });
    if (!r) throw new NotFoundException('Report not found.');
    if (action === 'remove') {
      if (r.targetType === ContentTarget.POST) await this.removePost(r.targetId, me, 'Removed after a report');
      else await this.comments.update(r.targetId, { status: CommentStatus.REMOVED });
    }
    await this.reports.update({ targetType: r.targetType, targetId: r.targetId, resolved: false }, {
      resolved: true,
      resolution: action,
    });
    return { ok: true };
  }

  listWords() {
    return this.words.find({ order: { language: 'ASC', word: 'ASC' } });
  }

  async addWord(word: string, language: string) {
    const w = await this.words.save(this.words.create({ word: word.trim().toLowerCase(), language }));
    this.moderation.invalidateWords();
    return w;
  }

  async removeWord(id: string) {
    await this.words.delete(id);
    this.moderation.invalidateWords();
    return { ok: true };
  }

  assertNotSelf(me: AuthUser, userId: string) {
    if (me.id === userId) throw new ForbiddenException();
  }
}
