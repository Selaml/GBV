import { BadRequestException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { generateSecret, generateURI, verify } from 'otplib';
import { AuthUser } from '../../common/decorators';
import { hashCode } from '../../common/crypto/field-crypto';
import { AccountKind, TWO_FACTOR_ROLES } from '../../common/enums';
import { AuditService } from '../audit/audit.service';
import { CaptchaService } from '../captcha/captcha.service';
import { SettingsService } from '../settings/settings.module';
import { User } from '../users/user.entity';
import { toPublicUser, UsersService } from '../users/users.service';
import { ChangePasswordDto, ChangePinDto, RegisterDto, UpdateProfileDto, UpgradeAccountDto } from './auth.dto';

export interface JwtPayload {
  sub: string;
  tfa: boolean;
  purpose?: 'session' | '2fa-challenge';
}

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;

@Injectable()
export class AuthService {
  private dummyHash: string | undefined;

  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly captcha: CaptchaService,
    private readonly audit: AuditService,
    private readonly settings: SettingsService,
  ) {}

  private needsTwoFactor(user: Pick<User, 'roles'>) {
    return this.config.get<boolean>('requireStaff2fa') && user.roles.some((r) => TWO_FACTOR_ROLES.includes(r));
  }

  /** Issues a signed-in session. Also used when an anonymous report creates its account. */
  issueSession(user: User) {
    return this.sessionResponse(user, false);
  }

  private sessionResponse(user: User, tfa: boolean) {
    const accessToken = this.jwt.sign({ sub: user.id, tfa, purpose: 'session' } satisfies JwtPayload);
    return {
      accessToken,
      user: toPublicUser(user),
      tfa,
      mustSetupTwoFactor: this.needsTwoFactor(user) && !user.twoFactorEnabled,
      mustChangePassword: user.mustChangePassword,
    };
  }

  async register(dto: RegisterDto) {
    this.captcha.verify(dto.captchaToken, dto.captchaAnswer);
    if (dto.username.startsWith('ref_')) throw new BadRequestException('Please choose a different username.');
    const user = await this.users.createUser({
      username: dto.username,
      password: dto.password,
      email: dto.email,
      phone: dto.phone,
      language: dto.language,
    });
    return this.sessionResponse(user, false);
  }

  async login(username: string, password: string) {
    const user = await this.users.findByUsernameWithSecrets(username);
    // Same message for unknown user and wrong password.
    const fail = () => new UnauthorizedException('Username or password is not correct.');
    // Reference accounts sign in only with their code + PIN, never with the hidden username.
    if (!user || user.kind === AccountKind.REFERENCE) {
      await this.burnTime(password);
      throw fail();
    }
    await this.checkSecret(user, password, fail);

    if (user.twoFactorEnabled) {
      const challengeToken = this.jwt.sign(
        { sub: user.id, tfa: false, purpose: '2fa-challenge' } satisfies JwtPayload,
        { expiresIn: '5m' },
      );
      return { twoFactorRequired: true as const, challengeToken };
    }
    if (this.needsTwoFactor(user)) void this.audit.log(user, 'auth.login_without_2fa', 'User', user.id);
    return this.sessionResponse(user, false);
  }

  /** Compare against a dummy hash so unknown accounts take as long as wrong secrets. */
  private async burnTime(secret: string) {
    this.dummyHash ??= await bcrypt.hash('timing-equaliser', 12);
    await bcrypt.compare(secret, this.dummyHash);
  }

  /** Checks a password or PIN, locking the account for a while after repeated failures. */
  private async checkSecret(user: User, secret: string, fail: () => Error) {
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new ForbiddenException('Too many attempts. Try again in a few minutes.');
    }
    if (!(await bcrypt.compare(secret, user.passwordHash))) {
      const failed = user.failedLogins + 1;
      await this.users.update(user.id, {
        failedLogins: failed >= MAX_FAILED_LOGINS ? 0 : failed,
        lockedUntil: failed >= MAX_FAILED_LOGINS ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null,
      });
      throw fail();
    }
    if (!user.isActive) throw new ForbiddenException('This account is not active.');
    await this.users.update(user.id, { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() });
  }

  /** Sign in to a reference account with the report reference code + PIN. */
  async loginWithReference(referenceCode: string, pin: string) {
    const fail = () => new UnauthorizedException('Reference code or PIN is not correct.');
    const user = await this.users.findByReferenceHashWithSecrets(hashCode(referenceCode));
    if (!user) {
      await this.burnTime(pin);
      throw fail();
    }
    await this.checkSecret(user, pin, fail);
    return this.sessionResponse(user, false);
  }

  /** Turns a reference account into a full account. Everything it holds is kept. */
  async upgrade(me: AuthUser, dto: UpgradeAccountDto) {
    const user = await this.users.findByIdWithSecrets(me.id);
    if (!user || user.kind !== AccountKind.REFERENCE) throw new BadRequestException('This account already has a username.');
    if (!(await bcrypt.compare(dto.pin, user.passwordHash))) throw new BadRequestException('Your PIN is not correct.');
    if (dto.username.startsWith('ref_') || (await this.users.usernameTaken(dto.username))) {
      throw new BadRequestException('That username is taken. Please choose another.');
    }
    await this.users.update(user.id, {
      username: dto.username,
      passwordHash: await bcrypt.hash(dto.password, 12),
      kind: AccountKind.FULL,
      referenceHash: null,
    });
    void this.audit.log(me, 'auth.upgrade_reference_account', 'User', user.id);
    return this.sessionResponse(await this.users.getById(user.id), false);
  }

  async changePin(me: AuthUser, dto: ChangePinDto) {
    const user = await this.users.findByIdWithSecrets(me.id);
    if (!user || user.kind !== AccountKind.REFERENCE) throw new BadRequestException('This account uses a password.');
    if (!(await bcrypt.compare(dto.currentPin, user.passwordHash))) {
      throw new BadRequestException('Your current PIN is not correct.');
    }
    await this.users.update(user.id, { passwordHash: await bcrypt.hash(dto.newPin, 12) });
    void this.audit.log(me, 'auth.change_pin', 'User', user.id);
    return { ok: true };
  }

  async loginWithTwoFactor(challengeToken: string, code: string) {
    let payload: JwtPayload;
    try {
      payload = this.jwt.verify<JwtPayload>(challengeToken);
    } catch {
      throw new UnauthorizedException('Your sign-in expired. Please start again.');
    }
    if (payload.purpose !== '2fa-challenge') throw new UnauthorizedException('Invalid sign-in step.');
    const user = await this.users.findByIdWithSecrets(payload.sub);
    if (!user || !user.isActive || !user.twoFactorEnabled || !user.twoFactorSecret) {
      throw new UnauthorizedException('Invalid sign-in step.');
    }
    if (!(await this.checkCode(user.twoFactorSecret, code))) {
      throw new UnauthorizedException('That code is not correct.');
    }
    void this.audit.log(user, 'auth.login_2fa', 'User', user.id);
    return this.sessionResponse(user, true);
  }

  private async checkCode(secret: string, code: string) {
    try {
      const result = await verify({ secret, token: code, epochTolerance: 30 });
      return result.valid;
    } catch {
      return false;
    }
  }

  async setupTwoFactor(me: AuthUser) {
    const user = await this.users.getById(me.id);
    if (user.twoFactorEnabled) throw new BadRequestException('Two-step login is already on.');
    const secret = generateSecret();
    await this.users.update(user.id, { twoFactorSecret: secret });
    const issuer = (await this.settings.get<string>('siteName')) || 'ለእሷ';
    return { secret, otpauthUrl: generateURI({ issuer, label: user.username, secret }) };
  }

  async enableTwoFactor(me: AuthUser, code: string) {
    const user = await this.users.findByIdWithSecrets(me.id);
    if (!user?.twoFactorSecret) throw new BadRequestException('Start two-step setup first.');
    if (!(await this.checkCode(user.twoFactorSecret, code))) throw new BadRequestException('That code is not correct.');
    await this.users.update(user.id, { twoFactorEnabled: true });
    void this.audit.log(me, 'auth.enable_2fa', 'User', user.id);
    user.twoFactorEnabled = true;
    return this.sessionResponse(user, true);
  }

  async me(me: AuthUser) {
    const user = await this.users.findByIdWithSecrets(me.id);
    if (!user) throw new UnauthorizedException();
    return {
      ...toPublicUser(user),
      email: user.email,
      phone: user.phone,
      tfa: me.tfa,
      mustSetupTwoFactor: this.needsTwoFactor(user) && !user.twoFactorEnabled,
      mustChangePassword: user.mustChangePassword,
    };
  }

  async updateProfile(me: AuthUser, dto: UpdateProfileDto) {
    const patch: Partial<User> = {};
    if (dto.language) patch.language = dto.language;
    if (dto.email !== undefined) patch.email = dto.email || null;
    if (dto.phone !== undefined) patch.phone = dto.phone || null;
    const user = await this.users.getById(me.id);
    Object.assign(user, patch);
    await this.users.save(user);
    return this.me(me);
  }

  async changePassword(me: AuthUser, dto: ChangePasswordDto) {
    const user = await this.users.findByIdWithSecrets(me.id);
    if (!user || !(await bcrypt.compare(dto.currentPassword, user.passwordHash))) {
      throw new BadRequestException('Your current password is not correct.');
    }
    await this.users.update(user.id, {
      passwordHash: await bcrypt.hash(dto.newPassword, 12),
      mustChangePassword: false,
    });
    void this.audit.log(me, 'auth.change_password', 'User', user.id);
    return { ok: true };
  }

  async verifyPassword(userId: string, password: string) {
    const user = await this.users.findByIdWithSecrets(userId);
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new BadRequestException('Your password is not correct.');
    }
  }
}
