import { Transform } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Role } from '../../common/enums';
import { PageQueryDto } from '../../common/pagination';

export const USERNAME_RULE = /^[a-z0-9_.]{3,30}$/;
export const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{10,128}$/;
export const PASSWORD_MESSAGE = 'Password must be at least 10 characters and include letters and numbers.';

const lower = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);

export class CreateStaffDto {
  @Transform(lower)
  @Matches(USERNAME_RULE, { message: 'Username: 3–30 characters, letters, numbers, _ or . only.' })
  username: string;

  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE })
  temporaryPassword: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(Role, { each: true })
  roles: Role[];

  @IsOptional()
  @IsUUID()
  institutionId?: string;
}

export class CreateFocalPersonDto {
  @Transform(lower)
  @Matches(USERNAME_RULE, { message: 'Username: 3–30 characters, letters, numbers, _ or . only.' })
  username: string;

  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE })
  temporaryPassword: string;

  @IsUUID()
  institutionId: string;
}

export class UpdateRolesDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(Role, { each: true })
  roles: Role[];

  @IsOptional()
  @IsUUID()
  institutionId?: string | null;
}

export class SetActiveDto {
  @IsBoolean()
  isActive: boolean;
}

export class UserListQueryDto extends PageQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  search?: string;

  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  staffOnly?: boolean;
}

export class ResetPasswordDto {
  @MinLength(10)
  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE })
  temporaryPassword: string;
}
