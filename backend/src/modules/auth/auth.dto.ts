import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
  registerDecorator,
  ValidationOptions,
} from 'class-validator';
import { PASSWORD_MESSAGE, PASSWORD_RULE, USERNAME_RULE } from '../users/users.dto';

const lower = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CaptchaFields {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  captchaToken?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  captchaAnswer?: string;
}

export class RegisterDto extends CaptchaFields {
  @Transform(lower)
  @Matches(USERNAME_RULE, { message: 'Username: 3–30 characters, letters, numbers, _ or . only. A nickname is fine.' })
  username: string;

  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE })
  password: string;

  @IsOptional()
  @Transform(trim)
  @IsEmail({}, { message: 'That email address does not look right.' })
  email?: string;

  @IsOptional()
  @Transform(trim)
  @Matches(/^\+?[0-9 ]{7,16}$/, { message: 'That phone number does not look right.' })
  phone?: string;

  @IsOptional()
  @IsIn(['en', 'am', 'om', 'ti'])
  language?: string;
}

export class LoginDto {
  @Transform(lower)
  @IsString()
  @MaxLength(40)
  username: string;

  @IsString()
  @MaxLength(128)
  password: string;
}

export class TwoFactorLoginDto {
  @IsString()
  challengeToken: string;

  @Matches(/^\d{6}$/, { message: 'Enter the 6-digit code from your authenticator app.' })
  code: string;
}

export class TwoFactorCodeDto {
  @Matches(/^\d{6}$/, { message: 'Enter the 6-digit code from your authenticator app.' })
  code: string;
}

export class ChangePasswordDto {
  @IsString()
  @MaxLength(128)
  currentPassword: string;

  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE })
  newPassword: string;
}

export class UpdateProfileDto {
  @IsOptional()
  @IsIn(['en', 'am', 'om', 'ti'])
  language?: string;

  @IsOptional()
  @Transform(trim)
  @IsEmail({}, { message: 'That email address does not look right.' })
  email?: string;

  @IsOptional()
  @Transform(trim)
  @Matches(/^(\+?[0-9 ]{7,16})?$/, { message: 'That phone number does not look right.' })
  phone?: string;
}

export class ConfirmPasswordDto {
  @IsString()
  @Length(1, 128)
  password: string;
}

// ------------------------------------------------------------------ reference accounts

export const PIN_RULE = /^\d{4,6}$/;
export const PIN_MESSAGE = 'Your PIN must be 4 to 6 digits.';

/** PINs anyone would try first: 1111, 1234, 4321, 123456 ... */
export function isWeakPin(pin: string): boolean {
  if (/^(\d)\1+$/.test(pin)) return true;
  const digits = pin.split('').map(Number);
  const steps = digits.slice(1).map((d, i) => d - digits[i]);
  return steps.every((s) => s === 1) || steps.every((s) => s === -1);
}

export function IsStrongPin(options?: ValidationOptions) {
  return (object: object, propertyName: string) =>
    registerDecorator({
      name: 'isStrongPin',
      target: object.constructor,
      propertyName,
      options: { message: 'That PIN is too easy to guess. Avoid PINs like 1111 or 1234.', ...options },
      validator: { validate: (v: unknown) => typeof v === 'string' && !isWeakPin(v) },
    });
}

export class ReferenceLoginDto {
  @IsString()
  @MinLength(8)
  @MaxLength(20)
  referenceCode: string;

  @Matches(PIN_RULE, { message: PIN_MESSAGE })
  pin: string;
}

/** First-time PIN for a reference code whose report has no account yet. */
export class ClaimReferenceDto {
  @IsString()
  @MinLength(8)
  @MaxLength(20)
  referenceCode: string;

  @Matches(PIN_RULE, { message: PIN_MESSAGE })
  @IsStrongPin()
  pin: string;
}

export class UpgradeAccountDto {
  @Matches(PIN_RULE, { message: PIN_MESSAGE })
  pin: string;

  @Transform(lower)
  @Matches(USERNAME_RULE, { message: 'Username: 3–30 characters, letters, numbers, _ or . only. A nickname is fine.' })
  username: string;

  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE })
  password: string;
}

export class ChangePinDto {
  @Matches(PIN_RULE, { message: PIN_MESSAGE })
  currentPin: string;

  @Matches(PIN_RULE, { message: PIN_MESSAGE })
  @IsStrongPin()
  newPin: string;
}
