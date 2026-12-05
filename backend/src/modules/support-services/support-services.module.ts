import { Body, Controller, Get, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { PartialType } from '@nestjs/mapped-types';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { Repository } from 'typeorm';
import { Audit, Public, Roles } from '../../common/decorators';
import { Role, SupportServiceType } from '../../common/enums';
import { Page, pageArgs, PageQueryDto } from '../../common/pagination';
import { SupportService } from './support-service.entity';

export class CreateSupportServiceDto {
  @IsEnum(SupportServiceType)
  type: SupportServiceType;

  @IsString()
  @MaxLength(160)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsString()
  @MaxLength(80)
  region: string;

  @IsString()
  @MaxLength(80)
  city: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  address?: string;

  @IsOptional()
  @Type(() => Number)
  @IsLatitude()
  latitude?: number;

  @IsOptional()
  @Type(() => Number)
  @IsLongitude()
  longitude?: number;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  openingHours?: string;

  @IsOptional()
  @IsBoolean()
  postRapeCare?: boolean;

  @IsOptional()
  @IsBoolean()
  isFree?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  services?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  languages?: string[];
}

export class UpdateSupportServiceDto extends PartialType(CreateSupportServiceDto) {
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class SupportServiceQueryDto extends PageQueryDto {
  @IsOptional()
  @IsEnum(SupportServiceType)
  type?: SupportServiceType;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  region?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  search?: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  postRapeCare?: boolean;
}

/** Shelter locations must stay secret from abusers: strip address and map position. */
export function toPublicService(s: SupportService) {
  if (s.type !== SupportServiceType.SHELTER) return s;
  return { ...s, address: null, latitude: null, longitude: null };
}

@Injectable()
export class SupportServicesService {
  constructor(@InjectRepository(SupportService) private readonly repo: Repository<SupportService>) {}

  async list(q: SupportServiceQueryDto, includeInactive = false): Promise<Page<SupportService>> {
    const { skip, take, page, limit } = pageArgs(q);
    const qb = this.repo
      .createQueryBuilder('s')
      .orderBy('s.postRapeCare', 'DESC')
      .addOrderBy('s.name', 'ASC')
      .skip(skip)
      .take(take);
    if (!includeInactive) qb.andWhere('s.isActive = true');
    if (q.type) qb.andWhere('s.type = :type', { type: q.type });
    if (q.region) qb.andWhere('s.region ILIKE :region', { region: q.region });
    if (q.city) qb.andWhere('s.city ILIKE :city', { city: q.city });
    if (q.search) qb.andWhere('(s.name ILIKE :s OR s.description ILIKE :s)', { s: `%${q.search}%` });
    if (q.postRapeCare) qb.andWhere('s.postRapeCare = true');
    const [items, total] = await qb.getManyAndCount();
    return { items, total, page, limit };
  }

  async get(id: string, includeInactive = false) {
    const s = await this.repo.findOne({ where: { id } });
    if (!s || (!includeInactive && !s.isActive)) throw new NotFoundException('Service not found.');
    return s;
  }

  create(dto: CreateSupportServiceDto) {
    return this.repo.save(this.repo.create({ ...dto, lastCheckedAt: new Date() }));
  }

  async update(id: string, dto: UpdateSupportServiceDto) {
    const s = await this.get(id, true);
    Object.assign(s, dto);
    return this.repo.save(s);
  }

  async verify(id: string) {
    const s = await this.get(id, true);
    s.isVerified = true;
    s.lastCheckedAt = new Date();
    return this.repo.save(s);
  }
}

@Controller('support-services')
class SupportServicesController {
  constructor(private readonly services: SupportServicesService) {}

  @Get()
  @Public()
  async list(@Query() q: SupportServiceQueryDto) {
    const page = await this.services.list(q);
    return { ...page, items: page.items.map(toPublicService) };
  }

  @Get(':id')
  @Public()
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return toPublicService(await this.services.get(id));
  }
}

@Controller('admin/support-services')
class SupportServicesAdminController {
  constructor(private readonly services: SupportServicesService) {}

  @Get()
  @Roles(Role.DIRECTORY_MANAGER, Role.SUPER_ADMIN)
  list(@Query() q: SupportServiceQueryDto) {
    return this.services.list(q, true);
  }

  @Post()
  @Roles(Role.DIRECTORY_MANAGER)
  @Audit('support_service.create', 'SupportService')
  create(@Body() dto: CreateSupportServiceDto) {
    return this.services.create(dto);
  }

  @Patch(':id')
  @Roles(Role.DIRECTORY_MANAGER)
  @Audit('support_service.update', 'SupportService')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateSupportServiceDto) {
    return this.services.update(id, dto);
  }

  @Post(':id/verify')
  @Roles(Role.DIRECTORY_MANAGER)
  @Audit('support_service.verify', 'SupportService')
  verify(@Param('id', ParseUUIDPipe) id: string) {
    return this.services.verify(id);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([SupportService])],
  controllers: [SupportServicesController, SupportServicesAdminController],
  providers: [SupportServicesService],
  exports: [SupportServicesService],
})
export class SupportServicesModule {}
