import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { In, MoreThan, Repository } from 'typeorm';
import { AuthUser } from '../../common/decorators';
import { MembershipStatus } from '../../common/enums';
import { HelpService } from '../help/help.service';
import { NotificationsService } from '../notifications/notifications.service';
import { UsersService } from '../users/users.service';
import { CreateGroupDto, ScheduleGroupSessionDto, UpdateGroupDto } from './therapy.dto';
import { GroupMembership, GroupSession, SupportGroup } from './therapy.entities';
import { TherapistsService } from './therapists.service';

@Injectable()
export class GroupsService {
  constructor(
    @InjectRepository(SupportGroup) private readonly groups: Repository<SupportGroup>,
    @InjectRepository(GroupMembership) private readonly members: Repository<GroupMembership>,
    @InjectRepository(GroupSession) private readonly sessions: Repository<GroupSession>,
    private readonly config: ConfigService,
    private readonly help: HelpService,
    private readonly therapists: TherapistsService,
    private readonly users: UsersService,
    private readonly notifications: NotificationsService,
  ) {}

  private async approvedCount(groupId: string) {
    return this.members.count({ where: { groupId, status: MembershipStatus.APPROVED } });
  }

  async listPublic() {
    const list = await this.groups.find({ where: { isActive: true }, relations: { therapist: true }, order: { createdAt: 'DESC' } });
    return Promise.all(
      list.map(async (g) => ({
        id: g.id,
        name: g.name,
        description: g.description,
        language: g.language,
        mode: g.mode,
        schedule: g.schedule,
        capacity: g.capacity,
        pricePerSession: g.pricePerSession,
        members: await this.approvedCount(g.id),
        therapist: { id: g.therapist.id, displayName: g.therapist.displayName },
      })),
    );
  }

  async join(groupId: string, me: AuthUser, message?: string) {
    const g = await this.groups.findOne({ where: { id: groupId, isActive: true }, relations: { therapist: true } });
    if (!g) throw new NotFoundException('Group not found.');
    if ((await this.approvedCount(g.id)) >= g.capacity) throw new BadRequestException('This group is full.');
    const existing = await this.members.findOne({ where: { groupId, userId: me.id } });
    if (existing && [MembershipStatus.REQUESTED, MembershipStatus.APPROVED].includes(existing.status)) {
      throw new BadRequestException('You have already asked to join this group.');
    }
    const m = existing ?? this.members.create({ groupId, userId: me.id });
    m.status = MembershipStatus.REQUESTED;
    m.message = message ?? null;
    // Free for people an admin approved for free group therapy; otherwise the group's price applies.
    m.freeAccess = g.pricePerSession <= 0 || (await this.help.hasGroupAccess(me.id));
    await this.members.save(m);
    await this.notifications.notify(g.therapist.userId, 'New group request', undefined, '/therapist/groups');
    return { ok: true };
  }

  async leave(groupId: string, me: AuthUser) {
    const m = await this.members.findOne({ where: { groupId, userId: me.id } });
    if (!m) throw new NotFoundException('You are not in this group.');
    m.status = MembershipStatus.LEFT;
    await this.members.save(m);
    return { ok: true };
  }

  async mine(me: AuthUser) {
    const list = await this.members.find({
      where: { userId: me.id },
      relations: { group: { therapist: true } },
      order: { createdAt: 'DESC' },
    });
    const approvedGroupIds = list.filter((m) => m.status === MembershipStatus.APPROVED).map((m) => m.groupId);
    const upcoming = await this.upcomingFor(approvedGroupIds);
    return list
      .filter((m) => m.status !== MembershipStatus.LEFT)
      .map((m) => ({
        id: m.id,
        status: m.status,
        sessions: upcoming.filter((s) => s.groupId === m.groupId).map(GroupsService.sessionView),
        freeAccess: m.freeAccess,
        group: {
          id: m.group.id,
          name: m.group.name,
          schedule: m.group.schedule,
          mode: m.group.mode,
          language: m.group.language,
          therapist: m.group.therapist.displayName,
          pricePerSession: m.group.pricePerSession,
          // Meeting details only after approval.
          meetingDetails: m.status === MembershipStatus.APPROVED ? m.group.meetingDetails : null,
        },
      }));
  }

  // ------------------------------------------------------------ therapist side

  async create(me: AuthUser, dto: CreateGroupDto) {
    const p = await this.therapists.approvedProfileOf(me);
    return this.groups.save(this.groups.create({ ...dto, therapistId: p.id }));
  }

  private async ownGroup(me: AuthUser, groupId: string) {
    const p = await this.therapists.approvedProfileOf(me);
    const g = await this.groups.findOne({ where: { id: groupId } });
    if (!g) throw new NotFoundException('Group not found.');
    if (g.therapistId !== p.id) throw new ForbiddenException('Not your group.');
    return g;
  }

  async update(me: AuthUser, groupId: string, dto: UpdateGroupDto) {
    const g = await this.ownGroup(me, groupId);
    Object.assign(g, dto);
    return this.groups.save(g);
  }

  async therapistGroups(me: AuthUser) {
    const p = await this.therapists.approvedProfileOf(me);
    const list = await this.groups.find({ where: { therapistId: p.id }, order: { createdAt: 'DESC' } });
    return Promise.all(
      list.map(async (g) => {
        const ms = await this.members.find({ where: { groupId: g.id }, order: { createdAt: 'ASC' } });
        const users = await Promise.all(ms.map((m) => this.users.findById(m.userId)));
        const upcoming = await this.upcomingFor([g.id]);
        return {
          ...g,
          sessions: upcoming.map(GroupsService.sessionView),
          members: ms
            .filter((m) => m.status !== MembershipStatus.LEFT)
            .map((m, i) => ({
              id: m.id,
              status: m.status,
              message: m.message,
              username: users[i]?.kind === 'REFERENCE' ? 'Private account' : users[i]?.username ?? 'unknown',
              freeAccess: m.freeAccess,
              createdAt: m.createdAt,
            })),
        };
      }),
    );
  }

  async decide(me: AuthUser, groupId: string, membershipId: string, action: 'approve' | 'reject' | 'remove') {
    const g = await this.ownGroup(me, groupId);
    const m = await this.members.findOne({ where: { id: membershipId, groupId: g.id } });
    if (!m) throw new NotFoundException('Request not found.');
    if (action === 'approve') {
      if ((await this.approvedCount(g.id)) >= g.capacity) throw new BadRequestException('The group is full.');
      m.status = MembershipStatus.APPROVED;
    } else {
      m.status = MembershipStatus.REJECTED;
    }
    await this.members.save(m);
    await this.notifications.notify(m.userId, 'You have a new update', undefined, '/my/sessions');
    return { ok: true };
  }

  // ------------------------------------------------------------ live group sessions

  static sessionView(s: GroupSession) {
    return { id: s.id, groupId: s.groupId, startsAt: s.startsAt, endsAt: s.endsAt, status: s.status };
  }

  /** Scheduled sessions that have not finished yet. */
  private upcomingFor(groupIds: string[]) {
    if (!groupIds.length) return Promise.resolve([] as GroupSession[]);
    return this.sessions.find({
      where: { groupId: In(groupIds), status: 'SCHEDULED', endsAt: MoreThan(new Date()) },
      order: { startsAt: 'ASC' },
      take: 50,
    });
  }

  async scheduleSession(me: AuthUser, groupId: string, dto: ScheduleGroupSessionDto) {
    const g = await this.ownGroup(me, groupId);
    if (g.mode !== 'ONLINE') throw new BadRequestException('Live sessions are for online groups. In-person groups meet at the place in the group details.');
    const startsAt = new Date(dto.startsAt);
    if (Number.isNaN(startsAt.getTime()) || startsAt.getTime() < Date.now() - 5 * 60_000) {
      throw new BadRequestException('Choose a time in the future.');
    }
    const session = await this.sessions.save(
      this.sessions.create({ groupId: g.id, startsAt, endsAt: new Date(startsAt.getTime() + dto.durationMinutes * 60_000) }),
    );
    const memberIds = (await this.members.find({ where: { groupId: g.id, status: MembershipStatus.APPROVED } })).map((m) => m.userId);
    await this.notifications.notify(memberIds, 'You have a new update', undefined, '/my/sessions');
    return GroupsService.sessionView(session);
  }

  async cancelSession(me: AuthUser, groupId: string, sessionId: string) {
    const g = await this.ownGroup(me, groupId);
    const s = await this.sessions.findOne({ where: { id: sessionId, groupId: g.id } });
    if (!s) throw new NotFoundException('Session not found.');
    s.status = 'CANCELLED';
    await this.sessions.save(s);
    const memberIds = (await this.members.find({ where: { groupId: g.id, status: MembershipStatus.APPROVED } })).map((m) => m.userId);
    await this.notifications.notify(memberIds, 'You have a new update', undefined, '/my/sessions');
    return { ok: true };
  }

  async endSession(sessionId: string) {
    await this.sessions.update({ id: sessionId, status: 'SCHEDULED' }, { status: 'ENDED' });
  }

  private openWindow(s: GroupSession) {
    if (s.status !== 'SCHEDULED') throw new BadRequestException('This session is not taking place.');
    const now = Date.now();
    if (now < s.startsAt.getTime() - 15 * 60_000) {
      throw new BadRequestException({ message: 'The room opens 15 minutes before the start.', opensAt: s.startsAt.getTime() - 15 * 60_000 });
    }
    if (now > s.endsAt.getTime()) throw new BadRequestException('This session has ended.');
  }

  /** Who may join a live session: the group's therapist (host) or an approved member. */
  async accessFor(sessionId: string, userId: string | undefined) {
    if (!userId) return null;
    const s = await this.sessions.findOne({ where: { id: sessionId }, relations: { group: { therapist: true } } });
    if (!s) return null;
    if (s.group.therapist.userId === userId) return { session: s, role: 'host' as const };
    const m = await this.members.findOne({ where: { groupId: s.groupId, userId, status: MembershipStatus.APPROVED } });
    return m ? { session: s, role: 'member' as const } : null;
  }

  async joinInfo(sessionId: string, me: AuthUser) {
    const access = await this.accessFor(sessionId, me.id);
    if (!access) throw new NotFoundException('Session not found.');
    this.openWindow(access.session);
    const g = access.session.group;
    return {
      sessionId: access.session.id,
      groupName: g.name,
      therapist: g.therapist.displayName,
      role: access.role,
      startsAt: access.session.startsAt,
      endsAt: access.session.endsAt,
      capacity: g.capacity,
      iceServers: this.config.get('iceServers'),
    };
  }

  /** Used by the call gateway; returns null when the person may not join right now. */
  async authorizeSocket(sessionId: string, userId: string | undefined) {
    const access = await this.accessFor(sessionId, userId);
    if (!access) return null;
    try {
      this.openWindow(access.session);
    } catch {
      return null;
    }
    return access;
  }
}
