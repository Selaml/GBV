import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Injectable,
  Logger,
  Module,
  NotFoundException,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { PartialType } from '@nestjs/mapped-types';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, IsString, IsUrl, Max, MaxLength, Min, MinLength } from 'class-validator';
import type { Response } from 'express';
import { Between, Column, Entity, Index, IsNull, MoreThan, Repository } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { Audit, AuthUser, CurrentUser, Public, Roles } from '../../common/decorators';
import { EventStatus, Role } from '../../common/enums';
import { NotificationsService } from '../notifications/notifications.service';
import { UsersService } from '../users/users.service';

@Entity('events')
export class PlatformEvent extends BaseEntity {
  @Column({ type: 'varchar', length: 160 })
  title: string;

  @Column({ type: 'text' })
  description: string;

  @Index()
  @Column({ type: 'timestamptz' })
  startsAt: Date;

  @Column({ type: 'timestamptz' })
  endsAt: Date;

  @Column({ type: 'varchar', length: 255, nullable: true })
  location: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  onlineLink: string | null;

  @Column({ type: 'varchar', length: 120 })
  organizer: string;

  /** Submitted by a partner organisation: needs approval before it is shown. */
  @Column({ type: 'boolean', default: false })
  isPartner: boolean;

  @Index()
  @Column({ type: 'enum', enum: EventStatus, default: EventStatus.PENDING })
  status: EventStatus;

  @Column({ type: 'int', nullable: true })
  capacity: number | null;

  @Column({ type: 'uuid' })
  createdById: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  reviewNote: string | null;
}

@Entity('event_registrations')
@Index(['eventId', 'userId'], { unique: true })
export class EventRegistration extends BaseEntity {
  @Index()
  @Column({ type: 'uuid' })
  eventId: string;

  @Index()
  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'timestamptz', nullable: true })
  reminderSentAt: Date | null;
}

class EventDto {
  @IsString()
  @MinLength(3)
  @MaxLength(160)
  title: string;

  @IsString()
  @MinLength(10)
  @MaxLength(5000)
  description: string;

  @IsDateString()
  startsAt: string;

  @IsDateString()
  endsAt: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string;

  @IsOptional()
  @IsUrl()
  onlineLink?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  organizer: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  capacity?: number;
}

class UpdateEventDto extends PartialType(EventDto) {}

class ReviewDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

function icsEscape(s: string) {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

function icsDate(d: Date) {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    @InjectRepository(PlatformEvent) private readonly events: Repository<PlatformEvent>,
    @InjectRepository(EventRegistration) private readonly regs: Repository<EventRegistration>,
    private readonly notifications: NotificationsService,
    private readonly users: UsersService,
  ) {}

  private validateTimes(startsAt: Date, endsAt: Date) {
    if (endsAt <= startsAt) throw new BadRequestException('The event must end after it starts.');
  }

  private async withCounts(list: PlatformEvent[], me?: AuthUser) {
    return Promise.all(
      list.map(async (e) => ({
        ...e,
        registered: await this.regs.count({ where: { eventId: e.id } }),
        isRegistered: me ? (await this.regs.count({ where: { eventId: e.id, userId: me.id } })) > 0 : false,
      })),
    );
  }

  async upcoming(me?: AuthUser) {
    const list = await this.events.find({
      where: { status: EventStatus.PUBLISHED, endsAt: MoreThan(new Date()) },
      order: { startsAt: 'ASC' },
    });
    return this.withCounts(list, me);
  }

  async get(id: string, me?: AuthUser) {
    const e = await this.events.findOne({ where: { id, status: EventStatus.PUBLISHED } });
    if (!e) throw new NotFoundException('Event not found.');
    return (await this.withCounts([e], me))[0];
  }

  async create(dto: EventDto, me: AuthUser, asPartner: boolean) {
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);
    this.validateTimes(startsAt, endsAt);
    const e = await this.events.save(
      this.events.create({
        ...dto,
        startsAt,
        endsAt,
        isPartner: asPartner,
        status: asPartner ? EventStatus.PENDING : EventStatus.PUBLISHED,
        createdById: me.id,
      }),
    );
    if (asPartner) {
      const managers = await this.users.idsWithRole(Role.EVENT_MANAGER);
      await this.notifications.notify(managers, 'New partner event to review', undefined, '/staff/events');
    }
    return e;
  }

  async update(id: string, dto: UpdateEventDto) {
    const e = await this.events.findOne({ where: { id } });
    if (!e) throw new NotFoundException('Event not found.');
    Object.assign(e, { ...dto, startsAt: dto.startsAt ? new Date(dto.startsAt) : e.startsAt, endsAt: dto.endsAt ? new Date(dto.endsAt) : e.endsAt });
    this.validateTimes(e.startsAt, e.endsAt);
    return this.events.save(e);
  }

  async setStatus(id: string, status: EventStatus, note?: string) {
    const e = await this.events.findOne({ where: { id } });
    if (!e) throw new NotFoundException('Event not found.');
    e.status = status;
    e.reviewNote = note ?? null;
    await this.events.save(e);
    if (status === EventStatus.CANCELLED) {
      const regs = await this.regs.find({ where: { eventId: id } });
      await this.notifications.notify(regs.map((r) => r.userId), 'An event you registered for was cancelled', undefined, '/events');
    }
    return e;
  }

  listAll(status?: EventStatus) {
    return this.events.find({ where: status ? { status } : {}, order: { startsAt: 'DESC' }, take: 300 });
  }

  myEvents(me: AuthUser) {
    return this.events.find({ where: { createdById: me.id }, order: { startsAt: 'DESC' } });
  }

  async register(id: string, me: AuthUser) {
    const e = await this.get(id, me);
    if (e.isRegistered) return { ok: true };
    if (e.capacity && e.registered >= e.capacity) throw new BadRequestException('This event is full.');
    await this.regs.save(this.regs.create({ eventId: id, userId: me.id }));
    return { ok: true };
  }

  async unregister(id: string, me: AuthUser) {
    await this.regs.delete({ eventId: id, userId: me.id });
    return { ok: true };
  }

  async ics(id: string) {
    const e = await this.events.findOne({ where: { id, status: EventStatus.PUBLISHED } });
    if (!e) throw new NotFoundException('Event not found.');
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//LeEsua//Events//EN',
      'BEGIN:VEVENT',
      `UID:${e.id}@bloom`,
      `DTSTAMP:${icsDate(new Date())}`,
      `DTSTART:${icsDate(e.startsAt)}`,
      `DTEND:${icsDate(e.endsAt)}`,
      `SUMMARY:${icsEscape(e.title)}`,
      `DESCRIPTION:${icsEscape(e.description.slice(0, 1000))}`,
      e.location ? `LOCATION:${icsEscape(e.location)}` : '',
      e.onlineLink ? `URL:${e.onlineLink}` : '',
      'END:VEVENT',
      'END:VCALENDAR',
    ].filter(Boolean);
    return lines.join('\r\n');
  }

  /** Neutral reminders, one day before. */
  @Cron(CronExpression.EVERY_30_MINUTES)
  async sendReminders() {
    try {
      const soon = await this.events.find({
        where: {
          status: EventStatus.PUBLISHED,
          startsAt: Between(new Date(), new Date(Date.now() + 24 * 3600_000)),
        },
      });
      for (const e of soon) {
        const regs = await this.regs.find({ where: { eventId: e.id, reminderSentAt: IsNull() } });
        if (!regs.length) continue;
        await this.notifications.notify(regs.map((r) => r.userId), 'Reminder: an event is coming up', e.title, `/events/${e.id}`);
        await this.regs.update(regs.map((r) => r.id), { reminderSentAt: new Date() });
      }
    } catch (err) {
      this.logger.error(`Event reminders failed: ${(err as Error).message}`);
    }
  }
}

@Controller('events')
class EventsController {
  constructor(private readonly events: EventsService) {}

  @Get()
  @Public()
  upcoming(@CurrentUser() me?: AuthUser) {
    return this.events.upcoming(me);
  }

  /** Partner organisations (any signed-in account) submit events for approval. */
  @Post('submit')
  submit(@Body() dto: EventDto, @CurrentUser() me: AuthUser) {
    return this.events.create(dto, me, true);
  }

  @Get('submitted/mine')
  mine(@CurrentUser() me: AuthUser) {
    return this.events.myEvents(me);
  }

  @Get(':id')
  @Public()
  get(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me?: AuthUser) {
    return this.events.get(id, me);
  }

  @Get(':id/calendar.ics')
  @Public()
  async ics(@Param('id', ParseUUIDPipe) id: string, @Res() res: Response) {
    const body = await this.events.ics(id);
    res.set({ 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="event.ics"' });
    res.send(body);
  }

  @Post(':id/register')
  @HttpCode(200)
  register(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return this.events.register(id, me);
  }

  @Delete(':id/register')
  unregister(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return this.events.unregister(id, me);
  }
}

@Controller('admin/events')
class EventsAdminController {
  constructor(private readonly events: EventsService) {}

  @Get()
  @Roles(Role.EVENT_MANAGER)
  list(@Query('status', new ParseEnumPipe(EventStatus, { optional: true })) status?: EventStatus) {
    return this.events.listAll(status);
  }

  @Post()
  @Roles(Role.EVENT_MANAGER)
  @Audit('event.create', 'Event')
  create(@Body() dto: EventDto, @CurrentUser() me: AuthUser) {
    return this.events.create(dto, me, false);
  }

  @Patch(':id')
  @Roles(Role.EVENT_MANAGER)
  @Audit('event.update', 'Event')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateEventDto) {
    return this.events.update(id, dto);
  }

  @Post(':id/approve')
  @Roles(Role.EVENT_MANAGER)
  @HttpCode(200)
  @Audit('event.approve', 'Event')
  approve(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ReviewDto) {
    return this.events.setStatus(id, EventStatus.PUBLISHED, dto.note);
  }

  @Post(':id/reject')
  @Roles(Role.EVENT_MANAGER)
  @HttpCode(200)
  @Audit('event.reject', 'Event')
  reject(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ReviewDto) {
    return this.events.setStatus(id, EventStatus.REJECTED, dto.note);
  }

  @Post(':id/cancel')
  @Roles(Role.EVENT_MANAGER)
  @HttpCode(200)
  @Audit('event.cancel', 'Event')
  cancel(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ReviewDto) {
    return this.events.setStatus(id, EventStatus.CANCELLED, dto.note);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([PlatformEvent, EventRegistration])],
  controllers: [EventsController, EventsAdminController],
  providers: [EventsService],
})
export class EventsModule {}
