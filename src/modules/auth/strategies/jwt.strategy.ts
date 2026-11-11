import { Injectable, UnauthorizedException, HttpStatus } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { AuthRepository } from '../auth.repository';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly authRepository: AuthRepository,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: { sub: string; role: string }) {
    const user = await this.authRepository.getUserById(payload.sub);

    if (!user) throw new UnauthorizedException('User not found');

    // Ban lives on the user row, but the access token carries no such claim:
    // check it on every request so a ban takes effect immediately instead of
    // waiting for the token to expire.
    if (user.status === 'banned') {
      throw new AppException({
        code: ERROR_CODES.ACCOUNT_BANNED,
        message: 'This account is banned — contact support',
        status: HttpStatus.FORBIDDEN,
      });
    }

    return {
      id: user.id,
      role: user.role,
      fullname: user.fullname,
      email: user.email,
    };
  }
}
