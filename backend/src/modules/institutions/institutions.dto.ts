import { PartialType } from '@nestjs/mapped-types';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { InstitutionType, ViolenceType } from '../../common/enums';
import { PageQueryDto } from '../../common/pagination';

const emptyToUndefined = ({ value }: { value: unknown }) => (value === '' ? undefined : value);

export class CreateInstitutionDto {
  @IsString()
  @MaxLength(160)
  name: string;

  @IsEnum(InstitutionType)
  type: InstitutionType;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  services?: string[];

  @IsOptional()
  @IsArray()
  @IsEnum(ViolenceType, { each: true })
  violenceTypes?: ViolenceType[];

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
  @IsString()
  @MaxLength(40)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  hotline?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsEmail()
  email?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsUrl()
  website?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  workingHours?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  languages?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(300, { each: true })
  afterReportSteps?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(120)
  cost?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  priority?: number;

  @IsOptional()
  @IsBoolean()
  acceptsReports?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(60)
  responseTimeDays?: number;
}

export class UpdateInstitutionDto extends PartialType(CreateInstitutionDto) {
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class InstitutionQueryDto extends PageQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  search?: string;

  @IsOptional()
  @IsEnum(InstitutionType)
  type?: InstitutionType;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  region?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  city?: string;

  @IsOptional()
  @IsEnum(ViolenceType)
  violenceType?: ViolenceType;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  acceptsReports?: boolean;
}

export class SuggestQueryDto {
  @IsEnum(ViolenceType)
  violenceType: ViolenceType;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  region?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  city?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30)
  limit?: number;
}
