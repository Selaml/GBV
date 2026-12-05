import { Body, Controller, Get, HttpCode, Patch, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthUser, CurrentUser, Public } from '../../common/decorators';
import {
  ChangePasswordDto,
  ChangePinDto,
  LoginDto,
  ReferenceLoginDto,
  UpgradeAccountDto,
  RegisterDto,
  TwoFactorCodeDto,
  TwoFactorLoginDto,
  UpdateProfileDto,
} from './auth.dto';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60 * 60_000 } })
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Post('login')
  @Public()
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto.username, dto.password);
  }

  @Post('login/reference')
  @Public()
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  loginReference(@Body() dto: ReferenceLoginDto) {
    return this.auth.loginWithReference(dto.referenceCode, dto.pin);
  }

  @Post('upgrade')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60 * 60_000 } })
  upgrade(@CurrentUser() me: AuthUser, @Body() dto: UpgradeAccountDto) {
    return this.auth.upgrade(me, dto);
  }

  @Post('pin')
  @HttpCode(200)
  changePin(@CurrentUser() me: AuthUser, @Body() dto: ChangePinDto) {
    return this.auth.changePin(me, dto);
  }

  @Post('login/2fa')
  @Public()
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  loginTwoFactor(@Body() dto: TwoFactorLoginDto) {
    return this.auth.loginWithTwoFactor(dto.challengeToken, dto.code);
  }

  @Get('me')
  me(@CurrentUser() me: AuthUser) {
    return this.auth.me(me);
  }

  @Patch('me')
  updateProfile(@CurrentUser() me: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.auth.updateProfile(me, dto);
  }

  @Post('password')
  @HttpCode(200)
  changePassword(@CurrentUser() me: AuthUser, @Body() dto: ChangePasswordDto) {
    return this.auth.changePassword(me, dto);
  }

  @Post('2fa/setup')
  setupTwoFactor(@CurrentUser() me: AuthUser) {
    return this.auth.setupTwoFactor(me);
  }

  @Post('2fa/enable')
  @HttpCode(200)
  enableTwoFactor(@CurrentUser() me: AuthUser, @Body() dto: TwoFactorCodeDto) {
    return this.auth.enableTwoFactor(me, dto.code);
  }
}
