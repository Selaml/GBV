import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { CaptchaFields } from '../auth/auth.dto';
import { HELP_CATEGORIES, ORG_TYPES } from './help.entities';
import type { HelpCategory, OrgType } from './help.entities';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const emptyToUndefined = ({ value }: { value: unknown }) => (value === '' ? undefined : value);

/** Public "Offer help" form. */
export class CreateOfferDto extends CaptchaFields {
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  orgName: string;

  @IsIn(ORG_TYPES)
  orgType: OrgType;

  @IsIn(HELP_CATEGORIES)
  category: HelpCategory;

  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(160)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  quantity: number;

  @IsIn(['MONTH', 'TOTAL'])
  period: 'MONTH' | 'TOTAL';

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsDateString()
  validUntil?: string;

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
  @MaxLength(300)
  address?: string;

  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  contactName: string;

  @Transform(trim)
  @Matches(/^\+?[0-9 ]{7,16}$/, { message: 'That phone number does not look right.' })
  contactPhone: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsEmail({}, { message: 'That email address does not look right.' })
  contactEmail?: string;

  @IsBoolean()
  privacyAgreed: boolean;

  /** Honeypot. */
  @IsOptional()
  @IsString()
  website?: string;
}

export class ReviewOfferDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

export class RedeemDto {
  @IsString()
  @MinLength(8)
  @MaxLength(20)
  code: string;
}

export class OfferActiveDto {
  @IsBoolean()
  active: boolean;
}

export class GrantTherapyDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(52)
  sessions: number;

  @IsBoolean()
  groupAccess: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class IssueVoucherDto {
  @IsUUID()
  offerId: string;
}
