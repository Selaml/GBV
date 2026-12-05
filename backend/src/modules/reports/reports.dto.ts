import { Type } from 'class-transformer';
import {
  Matches,
  ArrayMaxSize,
  ArrayMinSize,
  Equals,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ContactMode, MeetingPlace, ReportStatus, ViolenceType } from '../../common/enums';
import { CaptchaFields, IsStrongPin, PIN_MESSAGE, PIN_RULE } from '../auth/auth.dto';

export class ReportFieldsDto {
  @IsOptional()
  @IsEnum(ViolenceType)
  violenceType?: ViolenceType;

  @IsOptional()
  @IsDateString({}, { message: 'Use a date like 2026-11-30. A rough date is fine.' })
  incidentDate?: string;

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
  @MaxLength(1000)
  locationDetail?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  perpetratorDetails?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  contactInfo?: string;

  @IsOptional()
  @IsBoolean()
  involvesMinor?: boolean;
}

export class CreateAssistedReportDto extends ReportFieldsDto {
  @IsString()
  @MinLength(10, { message: 'Write what the survivor agreed to, in a sentence or two.' })
  @MaxLength(2000)
  consentStatement: string;
}

export class ShareSettingsDto {
  @IsBoolean()
  description: boolean;

  @IsBoolean()
  location: boolean;

  @IsBoolean()
  perpetrator: boolean;

  @IsBoolean()
  evidence: boolean;

  @IsBoolean()
  contact: boolean;
}

export class RecipientChoiceDto {
  @IsUUID()
  institutionId: string;

  @ValidateNested()
  @Type(() => ShareSettingsDto)
  share: ShareSettingsDto;
}

export class SubmitReportDto extends CaptchaFields {
  @IsArray()
  @ArrayMinSize(1, { message: 'Choose at least one institution.' })
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => RecipientChoiceDto)
  recipients: RecipientChoiceDto[];

  @IsBoolean()
  @Equals(true, { message: 'Please confirm that you agree to send this report.' })
  consent: boolean;

  /** Honeypot: real users never fill this in. */
  @IsOptional()
  @IsString()
  website?: string;

  /** Anonymous reports: the PIN for the private account made from the reference code. */
  @IsOptional()
  @Matches(PIN_RULE, { message: PIN_MESSAGE })
  @IsStrongPin()
  pin?: string;
}

export class AddRecipientsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => RecipientChoiceDto)
  recipients: RecipientChoiceDto[];

  @IsBoolean()
  @Equals(true, { message: 'Please confirm that you agree to send this report.' })
  consent: boolean;
}

export class MessageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  body: string;
}

export class UpdateStatusDto {
  @IsEnum(ReportStatus)
  status: ReportStatus;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}

export class InstitutionReportQueryDto {
  @IsOptional()
  @IsEnum(ReportStatus)
  status?: ReportStatus;
}

export class FollowUpDto {
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  note: string;
}

export class ContactCardDto {
  @IsString()
  @Matches(/^\+?[0-9 ]{7,16}$/, { message: 'That phone number does not look right.' })
  phone: string;

  @IsEnum(ContactMode)
  mode: ContactMode;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  safeTimes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  codeWord?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  ifSomeoneElseAnswers?: string;
}

export class ProposeMeetingDto {
  @IsDateString({}, { message: 'Choose a date and time.' })
  startsAt: string;

  @IsEnum(MeetingPlace)
  place: MeetingPlace;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  placeDetail?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
