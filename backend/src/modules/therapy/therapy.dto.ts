import { PartialType } from '@nestjs/mapped-types';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  Equals,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { SessionMode, SessionType } from '../../common/enums';

export class TherapistApplicationDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  displayName: string;

  @IsString()
  @MinLength(30, { message: 'Tell people a little about how you work (at least 30 characters).' })
  @MaxLength(3000)
  bio: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(15)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  specialties: string[];

  @IsArray()
  @ArrayMinSize(1)
  @IsIn(['en', 'am', 'om', 'ti'], { each: true })
  languages: string[];

  @IsIn(['female', 'male', 'other'])
  gender: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100000)
  pricePerSession: number;

  @IsBoolean()
  offersFreeSessions: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  donatedSessionsPerMonth?: number;

  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(SessionMode, { each: true })
  modes: SessionMode[];

  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(SessionType, { each: true })
  sessionTypes: SessionType[];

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
  practiceAddress?: string;

  @IsString()
  @MinLength(3)
  @MaxLength(60)
  licenseNumber: string;
}

export class UpdateTherapistProfileDto extends PartialType(TherapistApplicationDto) {}

export class TherapistQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  specialty?: string;

  @IsOptional()
  @IsIn(['en', 'am', 'om', 'ti'])
  language?: string;

  @IsOptional()
  @IsIn(['female', 'male', 'other'])
  gender?: string;

  @IsOptional()
  @IsEnum(SessionMode)
  mode?: SessionMode;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  freeOnly?: boolean;
}

export class ReviewApplicationDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

export class SlotDto {
  @IsDateString()
  startsAt: string;

  @IsDateString()
  endsAt: string;

  @IsEnum(SessionMode)
  mode: SessionMode;
}

export class CreateSlotsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => SlotDto)
  slots: SlotDto[];
}

export class CreateBookingDto {
  @IsUUID()
  slotId: string;

  @IsString()
  @MinLength(2)
  @MaxLength(40)
  nickname: string;

  /** Optional: every session is a secure call; voice or video is chosen when joining. */
  @IsOptional()
  @IsIn([SessionType.VIDEO, SessionType.VOICE])
  sessionType?: SessionType;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  safeContact?: string;

  @IsBoolean()
  @Equals(true, { message: 'Please confirm this is about gender-based violence.' })
  gbvConfirmed: boolean;

  /** Use one of the free sessions an admin gave this account. */
  @IsOptional()
  @IsBoolean()
  useFreeSession?: boolean;
}

export class RescheduleDto {
  @IsUUID()
  slotId: string;
}

export class CancelDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}

export class CreateGroupDto {
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  name: string;

  @IsString()
  @MinLength(10)
  @MaxLength(2000)
  description: string;

  @IsIn(['en', 'am', 'om', 'ti'])
  language: string;

  @IsEnum(SessionMode)
  mode: SessionMode;

  @IsString()
  @MaxLength(200)
  schedule: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  meetingDetails?: string;

  @Type(() => Number)
  @IsInt()
  @Min(2)
  @Max(50)
  capacity: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100000)
  pricePerSession?: number;
}

export class UpdateGroupDto extends PartialType(CreateGroupDto) {
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class ScheduleGroupSessionDto {
  @IsDateString()
  startsAt: string;

  @Type(() => Number)
  @IsInt()
  @Min(15)
  @Max(240)
  durationMinutes: number;
}

export class JoinGroupDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  message?: string;
}
