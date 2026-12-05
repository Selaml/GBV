import { Body, Controller, Get, Global, Module, Post } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IsArray, IsOptional, IsUUID } from 'class-validator';
import { AuthUser, CurrentUser } from '../../common/decorators';
import { Notification } from './notification.entity';
import { NotificationsService } from './notifications.service';

class MarkReadDto {
  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true })
  ids?: string[];
}

@Controller('notifications')
class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  async list(@CurrentUser() me: AuthUser) {
    const [items, unread] = await Promise.all([
      this.notifications.listForUser(me.id),
      this.notifications.unreadCount(me.id),
    ]);
    return { items, unread };
  }

  @Post('read')
  async markRead(@CurrentUser() me: AuthUser, @Body() dto: MarkReadDto) {
    await this.notifications.markRead(me.id, dto.ids);
    return { ok: true };
  }
}

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([Notification])],
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
