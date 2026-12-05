import { Controller, Get, Global, Module } from '@nestjs/common';
import { Public } from '../../common/decorators';
import { CaptchaService } from './captcha.service';

@Controller('captcha')
class CaptchaController {
  constructor(private readonly captcha: CaptchaService) {}

  @Get()
  @Public()
  create() {
    return this.captcha.create();
  }
}

@Global()
@Module({
  controllers: [CaptchaController],
  providers: [CaptchaService],
  exports: [CaptchaService],
})
export class CaptchaModule {}
