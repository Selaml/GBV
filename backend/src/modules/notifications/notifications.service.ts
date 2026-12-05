import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { Notification } from './notification.entity';

@Injectable()
export class NotificationsService {
  constructor(@InjectRepository(Notification) private readonly repo: Repository<Notification>) {}

  async notify(userIds: string | string[], title: string, body?: string, link?: string) {
    const ids = Array.isArray(userIds) ? userIds : [userIds];
    if (!ids.length) return;
    await this.repo.insert(ids.map((userId) => ({ userId, title, body: body ?? null, link: link ?? null })));
  }

  listForUser(userId: string) {
    return this.repo.find({ where: { userId }, order: { createdAt: 'DESC' }, take: 50 });
  }

  unreadCount(userId: string) {
    return this.repo.count({ where: { userId, readAt: IsNull() } });
  }

  async markRead(userId: string, ids?: string[]) {
    const where = ids?.length ? { userId, id: In(ids), readAt: IsNull() } : { userId, readAt: IsNull() };
    await this.repo.update(where, { readAt: new Date() });
  }

  async deleteForUser(userId: string) {
    await this.repo.delete({ userId });
  }
}
