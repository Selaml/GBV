import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { DonationCategory, DonationStatus } from '../../common/enums';
import { CaptchaFields } from '../auth/auth.dto';

export const PAYMENT_METHODS = ['TELEBIRR', 'CBE_BIRR', 'BANK_TRANSFER', 'CARD', 'CASH', 'OTHER'];

export const HELP_NEEDS = ['THERAPY', 'MEDICAL', 'SHELTER', 'LEGAL', 'MONEY'];
export const FUND_PURPOSES = ['GENERAL', 'THERAPY', 'MEDICAL', 'SHELTER', 'LEGAL', 'TRANSPORT', 'FOOD'];

/** "Ask for help": one application for therapy, medical care, a safe place, legal help and/or money. */
export class ApplyDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Choose at least one kind of help.' })
  @IsIn(HELP_NEEDS, { each: true })
  needs: string[];

  @IsOptional()
  @IsString()
  @MaxLength(120)
  preferredArea?: string;

  /** Money requests only. */
  @IsOptional()
  @IsEnum(DonationCategory)
  category?: DonationCategory;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(1_000_000)
  amountRequested?: number;

  @IsString()
  @MinLength(20, { message: 'Please explain what the support is for (at least 20 characters).' })
  @MaxLength(4000)
  reason: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  payeeDetails?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  region?: string;

  /** Optional reference code of her report, to show the institution verified it. */
  @IsOptional()
  @IsString()
  @MaxLength(20)
  referenceCode?: string;
}

export class AssignDto {
  @IsUUID()
  socialWorkerId: string;
}

export class VerifyDto {
  @IsBoolean()
  verified: boolean;

  @IsString()
  @MinLength(10)
  @MaxLength(4000)
  note: string;
}

export class DecisionDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  amountApproved?: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

export class PayDto {
  @IsIn(PAYMENT_METHODS)
  method: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  reference: string;
}

export class ContributeDto extends CaptchaFields {
  @IsOptional()
  @IsIn(FUND_PURPOSES)
  purpose?: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(10_000_000)
  amount: number;

  @IsIn(PAYMENT_METHODS)
  method: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  donorName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  donorContact?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  reference?: string;
}

export class RecordIncomeDto {
  @IsOptional()
  @IsIn(FUND_PURPOSES)
  purpose?: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  amount: number;

  @IsIn(PAYMENT_METHODS)
  method: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  reference?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  donorName?: string;
}

export class ApplicationQueryDto {
  @IsOptional()
  @IsEnum(DonationStatus)
  status?: DonationStatus;
}
