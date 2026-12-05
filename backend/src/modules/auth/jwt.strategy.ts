import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthUser } from '../../common/decorators';
import { UsersService } from '../users/users.service';
import { JwtPayload } from './auth.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly users: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('jwt.secret')!,
    });
  }

  /** Roles are read fresh from the database, so a removed role takes effect immediately. */
  async validate(payload: JwtPayload): Promise<AuthUser | false> {
    if (payload.purpose && payload.purpose !== 'session') return false;
    const user = await this.users.findById(payload.sub);
    if (!user || !user.isActive) return false;
    return {
      id: user.id,
      username: user.username,
      roles: user.roles,
      kind: user.kind,
      institutionId: user.institutionId,
      tfa: payload.tfa === true,
    };
  }
}
