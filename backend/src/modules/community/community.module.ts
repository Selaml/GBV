import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Module,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IsBoolean, IsEnum, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { Audit, AuthUser, CurrentUser, Public, Roles } from '../../common/decorators';
import { CommentStatus, ContentTarget, PostStatus, Role } from '../../common/enums';
import { PageQueryDto } from '../../common/pagination';
import { BannedWord, Comment, ContentReport, Post as PostEntity, UserBlock } from './community.entities';
import { CommunityService } from './community.service';
import { ModerationService } from './moderation.service';

const LANGS = ['en', 'am', 'om', 'ti'];

class PostDto {
  @IsString()
  @MinLength(3)
  @MaxLength(160)
  title: string;

  @IsString()
  @MinLength(30, { message: 'Please write at least a few sentences.' })
  @MaxLength(20000)
  body: string;

  @IsBoolean()
  anonymous: boolean;

  @IsIn(LANGS)
  language: string;
}

class CommentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(3000)
  body: string;

  @IsOptional()
  @IsBoolean()
  anonymous?: boolean;

  @IsOptional()
  @IsUUID()
  parentId?: string;
}

class ContentRefDto {
  @IsEnum(ContentTarget)
  targetType: ContentTarget;

  @IsUUID()
  targetId: string;
}

class ReportContentDto extends ContentRefDto {
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason: string;
}

class NoteDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

class WordDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  word: string;

  @IsIn(LANGS)
  language: string;
}

class ListPostsQuery extends PageQueryDto {
  @IsOptional()
  @IsIn(LANGS)
  language?: string;
}

class ResolveDto {
  @IsIn(['dismiss', 'remove'])
  action: 'dismiss' | 'remove';
}

@Controller('community')
class CommunityController {
  constructor(private readonly community: CommunityService) {}

  @Get('posts')
  @Public()
  list(@Query() q: ListPostsQuery) {
    return this.community.listPublished(q);
  }

  @Get('posts/mine')
  mine(@CurrentUser() me: AuthUser) {
    return this.community.myPosts(me);
  }

  @Get('posts/:id')
  @Public()
  get(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me?: AuthUser) {
    return this.community.getPublished(id, me);
  }

  @Post('posts')
  @Throttle({ default: { limit: 5, ttl: 24 * 60 * 60_000 } })
  create(@CurrentUser() me: AuthUser, @Body() dto: PostDto) {
    return this.community.createPost(me, dto);
  }

  @Patch('posts/:id')
  update(@CurrentUser() me: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: PostDto) {
    return this.community.updatePost(me, id, dto);
  }

  @Delete('posts/:id')
  remove(@CurrentUser() me: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.community.deletePost(me, id);
  }

  @Post('posts/:id/comments')
  @Throttle({ default: { limit: 30, ttl: 60 * 60_000 } })
  comment(@CurrentUser() me: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CommentDto) {
    return this.community.addComment(me, id, dto.body, dto.anonymous ?? false, dto.parentId);
  }

  @Delete('comments/:id')
  deleteComment(@CurrentUser() me: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.community.deleteComment(me, id);
  }

  @Post('reports')
  @Throttle({ default: { limit: 20, ttl: 60 * 60_000 } })
  report(@CurrentUser() me: AuthUser, @Body() dto: ReportContentDto) {
    return this.community.reportContent(me, dto.targetType, dto.targetId, dto.reason);
  }

  @Post('blocks')
  block(@CurrentUser() me: AuthUser, @Body() dto: ContentRefDto) {
    return this.community.block(me, dto.targetType, dto.targetId);
  }

  @Get('blocks')
  blocks(@CurrentUser() me: AuthUser) {
    return this.community.myBlocks(me);
  }

  @Delete('blocks/:id')
  unblock(@CurrentUser() me: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.community.unblock(me, id);
  }
}

@Controller('admin/community')
class CommunityAdminController {
  constructor(private readonly community: CommunityService) {}

  @Get('posts')
  @Roles(Role.MODERATOR)
  posts(@Query('status', new ParseEnumPipe(PostStatus, { optional: true })) status?: PostStatus) {
    return this.community.modPosts(status);
  }

  @Post('posts/:id/approve')
  @Roles(Role.MODERATOR)
  @HttpCode(200)
  @Audit('community.approve_post', 'Post')
  approve(@Param('id', ParseUUIDPipe) id: string, @Body() dto: NoteDto, @CurrentUser() me: AuthUser) {
    return this.community.decidePost(id, true, me, dto.note);
  }

  @Post('posts/:id/reject')
  @Roles(Role.MODERATOR)
  @HttpCode(200)
  @Audit('community.reject_post', 'Post')
  reject(@Param('id', ParseUUIDPipe) id: string, @Body() dto: NoteDto, @CurrentUser() me: AuthUser) {
    return this.community.decidePost(id, false, me, dto.note);
  }

  @Post('posts/:id/remove')
  @Roles(Role.MODERATOR)
  @HttpCode(200)
  @Audit('community.remove_post', 'Post')
  removePost(@Param('id', ParseUUIDPipe) id: string, @Body() dto: NoteDto, @CurrentUser() me: AuthUser) {
    return this.community.removePost(id, me, dto.note);
  }

  @Get('comments')
  @Roles(Role.MODERATOR)
  comments(@Query('status', new ParseEnumPipe(CommentStatus, { optional: true })) status?: CommentStatus) {
    return this.community.modComments(status);
  }

  @Post('comments/:id/approve')
  @Roles(Role.MODERATOR)
  @HttpCode(200)
  @Audit('community.approve_comment', 'Comment')
  approveComment(@Param('id', ParseUUIDPipe) id: string) {
    return this.community.decideComment(id, true);
  }

  @Post('comments/:id/remove')
  @Roles(Role.MODERATOR)
  @HttpCode(200)
  @Audit('community.remove_comment', 'Comment')
  removeComment(@Param('id', ParseUUIDPipe) id: string) {
    return this.community.decideComment(id, false);
  }

  @Get('reports')
  @Roles(Role.MODERATOR)
  reports() {
    return this.community.openReports();
  }

  @Post('reports/:id/resolve')
  @Roles(Role.MODERATOR)
  @HttpCode(200)
  @Audit('community.resolve_report', 'ContentReport')
  resolve(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ResolveDto, @CurrentUser() me: AuthUser) {
    return this.community.resolveReport(id, dto.action, me);
  }

  @Get('banned-words')
  @Roles(Role.MODERATOR)
  words() {
    return this.community.listWords();
  }

  @Post('banned-words')
  @Roles(Role.MODERATOR)
  @Audit('community.add_banned_word', 'BannedWord')
  addWord(@Body() dto: WordDto) {
    return this.community.addWord(dto.word, dto.language);
  }

  @Delete('banned-words/:id')
  @Roles(Role.MODERATOR)
  @Audit('community.remove_banned_word', 'BannedWord')
  removeWord(@Param('id', ParseUUIDPipe) id: string) {
    return this.community.removeWord(id);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([PostEntity, Comment, ContentReport, UserBlock, BannedWord])],
  controllers: [CommunityController, CommunityAdminController],
  providers: [CommunityService, ModerationService],
})
export class CommunityModule {}
