import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Repository } from 'typeorm';
import { Audit, AuthUser, CurrentUser, Public, Roles } from '../../common/decorators';
import { ContentStatus, Role, ViolenceType } from '../../common/enums';
import { GuidanceArticle, GuidanceContent } from './guidance.entity';

const LANGS = ['en', 'am', 'om', 'ti'];

class GuidanceContentDto implements GuidanceContent {
  @IsString()
  @MinLength(3)
  @MaxLength(160)
  title: string;

  @IsString()
  @MaxLength(1000)
  summary: string;

  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(600, { each: true })
  urgentSteps: string[];

  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(600, { each: true })
  whatToDo: string[];

  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(600, { each: true })
  whatNotToDo: string[];

  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(600, { each: true })
  evidenceTips: string[];

  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(600, { each: true })
  rights: string[];

  @IsString()
  @MaxLength(1000)
  whoToContact: string;
}

class CreateGuidanceDto {
  @IsEnum(ViolenceType)
  category: ViolenceType;

  @IsIn(LANGS)
  language: string;

  @ValidateNested()
  @Type(() => GuidanceContentDto)
  draft: GuidanceContentDto;
}

class UpdateGuidanceDto {
  @ValidateNested()
  @Type(() => GuidanceContentDto)
  draft: GuidanceContentDto;
}

class ReviewDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

class LangQueryDto {
  @IsOptional()
  @IsIn(LANGS)
  language?: string;
}

export interface PublicGuidance extends GuidanceContent {
  id: string;
  category: ViolenceType;
  language: string;
  lastReviewedAt: Date | null;
  /** true when the requested language was not available and English is shown */
  isFallback: boolean;
}

@Injectable()
export class GuidanceService {
  constructor(@InjectRepository(GuidanceArticle) private readonly repo: Repository<GuidanceArticle>) {}

  private toPublic(a: GuidanceArticle, requested: string): PublicGuidance {
    return {
      ...(a.published as GuidanceContent),
      id: a.id,
      category: a.category,
      language: a.language,
      lastReviewedAt: a.lastReviewedAt,
      isFallback: a.language !== requested,
    };
  }

  /** All published guidance in a language, falling back to English per category. */
  async listPublished(language = 'en'): Promise<PublicGuidance[]> {
    const rows = await this.repo
      .createQueryBuilder('g')
      .where('g.published IS NOT NULL')
      .andWhere('g.language IN (:...langs)', { langs: [language, 'en'] })
      .getMany();
    const byCat = new Map<ViolenceType, GuidanceArticle>();
    for (const r of rows) {
      const cur = byCat.get(r.category);
      if (!cur || r.language === language) byCat.set(r.category, r);
    }
    const order = Object.values(ViolenceType);
    return [...byCat.values()]
      .sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category))
      .map((a) => this.toPublic(a, language));
  }

  async getPublished(category: ViolenceType, language = 'en'): Promise<PublicGuidance> {
    const list = await this.listPublished(language);
    const found = list.find((g) => g.category === category);
    if (!found) throw new NotFoundException('No guidance is published for this topic yet.');
    return found;
  }

  listAll() {
    return this.repo.find({ order: { category: 'ASC', language: 'ASC' } });
  }

  async get(id: string) {
    const a = await this.repo.findOne({ where: { id } });
    if (!a) throw new NotFoundException('Article not found.');
    return a;
  }

  async create(dto: CreateGuidanceDto, me: AuthUser) {
    const exists = await this.repo.count({ where: { category: dto.category, language: dto.language } });
    if (exists) throw new ConflictException('An article for this topic and language already exists. Edit it instead.');
    return this.repo.save(
      this.repo.create({ category: dto.category, language: dto.language, draft: dto.draft, lastEditorId: me.id }),
    );
  }

  async updateDraft(id: string, dto: UpdateGuidanceDto, me: AuthUser) {
    const a = await this.get(id);
    a.draft = dto.draft;
    a.status = ContentStatus.DRAFT;
    a.lastEditorId = me.id;
    a.reviewNote = null;
    return this.repo.save(a);
  }

  async submit(id: string) {
    const a = await this.get(id);
    if (a.status === ContentStatus.IN_REVIEW) throw new BadRequestException('Already waiting for review.');
    a.status = ContentStatus.IN_REVIEW;
    return this.repo.save(a);
  }

  async approve(id: string, me: AuthUser, note?: string) {
    const a = await this.get(id);
    if (a.status !== ContentStatus.IN_REVIEW) throw new BadRequestException('Only articles waiting for review can be approved.');
    if (a.lastEditorId === me.id) throw new ForbiddenException('A reviewer cannot approve their own edits.');
    a.published = a.draft;
    a.status = ContentStatus.PUBLISHED;
    a.reviewerId = me.id;
    a.reviewNote = note ?? null;
    a.publishedAt = new Date();
    a.lastReviewedAt = new Date();
    a.publishedVersion += 1;
    return this.repo.save(a);
  }

  async reject(id: string, me: AuthUser, note?: string) {
    const a = await this.get(id);
    if (a.status !== ContentStatus.IN_REVIEW) throw new BadRequestException('Only articles waiting for review can be rejected.');
    if (!note) throw new BadRequestException('Please explain what needs to change.');
    a.status = ContentStatus.REJECTED;
    a.reviewerId = me.id;
    a.reviewNote = note;
    return this.repo.save(a);
  }
}

@Controller('guidance')
class GuidanceController {
  constructor(private readonly guidance: GuidanceService) {}

  @Get()
  @Public()
  list(@Query() q: LangQueryDto) {
    return this.guidance.listPublished(q.language);
  }

  @Get(':category')
  @Public()
  get(@Param('category', new ParseEnumPipe(ViolenceType)) category: ViolenceType, @Query() q: LangQueryDto) {
    return this.guidance.getPublished(category, q.language);
  }
}

@Controller('admin/guidance')
class GuidanceAdminController {
  constructor(private readonly guidance: GuidanceService) {}

  @Get()
  @Roles(Role.CONTENT_EDITOR, Role.CONTENT_REVIEWER)
  list() {
    return this.guidance.listAll();
  }

  @Get(':id')
  @Roles(Role.CONTENT_EDITOR, Role.CONTENT_REVIEWER)
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.guidance.get(id);
  }

  @Post()
  @Roles(Role.CONTENT_EDITOR)
  @Audit('guidance.create', 'GuidanceArticle')
  create(@Body() dto: CreateGuidanceDto, @CurrentUser() me: AuthUser) {
    return this.guidance.create(dto, me);
  }

  @Patch(':id')
  @Roles(Role.CONTENT_EDITOR)
  @Audit('guidance.update', 'GuidanceArticle')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateGuidanceDto, @CurrentUser() me: AuthUser) {
    return this.guidance.updateDraft(id, dto, me);
  }

  @Post(':id/submit')
  @Roles(Role.CONTENT_EDITOR)
  @Audit('guidance.submit', 'GuidanceArticle')
  submit(@Param('id', ParseUUIDPipe) id: string) {
    return this.guidance.submit(id);
  }

  @Post(':id/approve')
  @Roles(Role.CONTENT_REVIEWER)
  @Audit('guidance.approve', 'GuidanceArticle')
  approve(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ReviewDto, @CurrentUser() me: AuthUser) {
    return this.guidance.approve(id, me, dto.note);
  }

  @Post(':id/reject')
  @Roles(Role.CONTENT_REVIEWER)
  @Audit('guidance.reject', 'GuidanceArticle')
  reject(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ReviewDto, @CurrentUser() me: AuthUser) {
    return this.guidance.reject(id, me, dto.note);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([GuidanceArticle])],
  controllers: [GuidanceController, GuidanceAdminController],
  providers: [GuidanceService],
  exports: [GuidanceService],
})
export class GuidanceModule {}
