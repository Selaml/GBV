import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MeetingPlace, MeetingStatus, MessageSender } from '../../common/enums';
import { ReportMeeting } from './entities/report-meeting.entity';
import { ContactCard, ReportRecipient } from './entities/report-recipient.entity';
import { ContactCardDto, ProposeMeetingDto } from './reports.dto';

const MAX_DAYS_AHEAD = 90;

export type MeetingAction = 'accept' | 'decline' | 'cancel';

/**
 * Safe-contact card and meeting requests between a survivor and one institution.
 * Callers check who may act on the recipient first; this service applies the rules.
 */
@Injectable()
export class ReportContactService {
  constructor(
    @InjectRepository(ReportRecipient) private readonly recipients: Repository<ReportRecipient>,
    @InjectRepository(ReportMeeting) private readonly meetings: Repository<ReportMeeting>,
  ) {}

  // ---------------------------------------------------------------- contact card

  async setContact(rec: ReportRecipient, dto: ContactCardDto) {
    const card: ContactCard = {
      phone: dto.phone.trim(),
      mode: dto.mode,
      safeTimes: dto.safeTimes?.trim() || null,
      codeWord: dto.codeWord?.trim() || null,
      ifSomeoneElseAnswers: dto.ifSomeoneElseAnswers?.trim() || null,
    };
    await this.recipients.update(rec.id, { contactCard: card, contactSharedAt: new Date() });
  }

  async clearContact(rec: ReportRecipient) {
    await this.recipients.update(rec.id, { contactCard: null, contactSharedAt: null });
  }

  // ---------------------------------------------------------------- meetings

  listFor(recipientId: string) {
    return this.meetings.find({ where: { recipientId }, order: { createdAt: 'DESC' } });
  }

  static view(m: ReportMeeting) {
    return {
      id: m.id,
      proposedBy: m.proposedBy,
      startsAt: m.startsAt,
      place: m.place,
      placeDetail: m.placeDetail,
      note: m.note,
      status: m.status,
      respondedAt: m.respondedAt,
      createdAt: m.createdAt,
    };
  }

  /** A new proposal replaces any proposal still waiting for an answer. */
  async propose(rec: ReportRecipient, by: MessageSender, dto: ProposeMeetingDto, actorId: string | null) {
    const startsAt = new Date(dto.startsAt);
    const now = Date.now();
    if (Number.isNaN(startsAt.getTime()) || startsAt.getTime() < now + 30 * 60_000) {
      throw new BadRequestException('Choose a time at least 30 minutes from now.');
    }
    if (startsAt.getTime() > now + MAX_DAYS_AHEAD * 86_400_000) {
      throw new BadRequestException(`Choose a time within the next ${MAX_DAYS_AHEAD} days.`);
    }
    const detail = dto.placeDetail?.trim() || null;
    if (dto.place === MeetingPlace.SURVIVOR_CHOICE && !detail) {
      throw new BadRequestException('Write where you would like to meet.');
    }
    await this.meetings.update(
      { recipientId: rec.id, status: MeetingStatus.PROPOSED },
      { status: MeetingStatus.REPLACED, respondedAt: new Date() },
    );
    return this.meetings.save(
      this.meetings.create({
        recipientId: rec.id,
        proposedBy: by,
        startsAt,
        place: dto.place,
        placeDetail: dto.place === MeetingPlace.INSTITUTION_OFFICE ? null : detail,
        note: dto.note?.trim() || null,
        status: MeetingStatus.PROPOSED,
        actorId,
      }),
    );
  }

  /**
   * accept / decline: only the side that did NOT propose, while it is still proposed.
   * cancel: either side once accepted, or the proposer while it is still proposed.
   */
  async respond(rec: ReportRecipient, meetingId: string, by: MessageSender, action: MeetingAction, actorId: string | null) {
    const m = await this.meetings.findOne({ where: { id: meetingId, recipientId: rec.id } });
    if (!m) throw new NotFoundException('Meeting not found.');
    let status: MeetingStatus;
    if (action === 'cancel') {
      const own = m.proposedBy === by && m.status === MeetingStatus.PROPOSED;
      if (!own && m.status !== MeetingStatus.ACCEPTED) throw new BadRequestException('This meeting cannot be cancelled.');
      status = MeetingStatus.CANCELLED;
    } else {
      if (m.status !== MeetingStatus.PROPOSED) throw new BadRequestException('This request was already answered.');
      if (m.proposedBy === by) throw new BadRequestException('The other side needs to answer this request.');
      status = action === 'accept' ? MeetingStatus.ACCEPTED : MeetingStatus.DECLINED;
    }
    await this.meetings.update(m.id, { status, respondedAt: new Date(), actorId });
    return { ...m, status };
  }
}
