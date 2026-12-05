import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomBytes, randomInt } from 'crypto';
import { safeEqual } from '../../common/crypto/field-crypto';

export interface CaptchaChallenge {
  token: string;
  question: string;
}

/**
 * Stateless arithmetic captcha. The token carries an HMAC of the answer and an
 * expiry, so nothing is stored and no IP or device data is needed.
 */
@Injectable()
export class CaptchaService {
  private readonly ttlMs = 10 * 60 * 1000;

  constructor(private readonly config: ConfigService) {}

  private sign(payload: string): string {
    return createHmac('sha256', this.config.get<string>('captchaSecret')!).update(payload).digest('base64url');
  }

  create(): CaptchaChallenge {
    const a = randomInt(2, 10);
    const b = randomInt(2, 10);
    const exp = Date.now() + this.ttlMs;
    const nonce = randomBytes(8).toString('base64url');
    const payload = `${exp}.${nonce}`;
    const sig = this.sign(`${payload}.${a + b}`);
    return { token: `${payload}.${sig}`, question: `${a} + ${b}` };
  }

  verify(token: string | undefined, answer: string | number | undefined): void {
    if (!token || answer === undefined || answer === null || answer === '') {
      throw new BadRequestException({ message: 'Please answer the check question.', code: 'CAPTCHA_REQUIRED' });
    }
    const parts = token.split('.');
    if (parts.length !== 3) throw new BadRequestException({ message: 'Check failed. Try again.', code: 'CAPTCHA_INVALID' });
    const [exp, nonce, sig] = parts;
    if (Number(exp) < Date.now()) {
      throw new BadRequestException({ message: 'The check question expired. Try again.', code: 'CAPTCHA_EXPIRED' });
    }
    const expected = this.sign(`${exp}.${nonce}.${String(answer).trim()}`);
    if (!safeEqual(expected, sig)) {
      throw new BadRequestException({ message: 'That answer is not right. Try again.', code: 'CAPTCHA_INVALID' });
    }
  }
}
