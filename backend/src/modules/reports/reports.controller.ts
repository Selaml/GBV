import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseEnumPipe,
  Put,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import { Audit, AuthUser, CurrentUser, Public, Roles } from '../../common/decorators';
import { Role } from '../../common/enums';
import { InstitutionReportsService } from './institution-reports.service';
import { ReportAlertsService } from './report-alerts.service';
import { ClaimReferenceDto } from '../auth/auth.dto';
import { MeetingAction } from './report-contact.service';
import {
  AddRecipientsDto,
  ContactCardDto,
  CreateAssistedReportDto,
  FollowUpDto,
  InstitutionReportQueryDto,
  MessageDto,
  ProposeMeetingDto,
  ReportFieldsDto,
  SubmitReportDto,
  UpdateStatusDto,
} from './reports.dto';
import { ReportAccessor, ReportsService } from './reports.service';

export const REFERENCE_HEADER = 'x-reference-code';
const MAX_UPLOAD_BYTES = parseInt(process.env.MAX_UPLOAD_MB ?? '15', 10) * 1024 * 1024;
export const uploadOptions = { storage: memoryStorage(), limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } };

function accessor(user: AuthUser | undefined, code: string | undefined): ReportAccessor {
  return { user, referenceCode: code };
}

function sendFile(res: Response, data: Buffer, mimeType: string, name: string) {
  res.set({
    'Content-Type': mimeType,
    'Content-Disposition': `attachment; filename="${encodeURIComponent(name)}"`,
    'Cache-Control': 'no-store',
  });
  return new StreamableFile(data);
}

const meetingAction = new ParseEnumPipe({ accept: 'accept', decline: 'decline', cancel: 'cancel' });

/**
 * Survivor-facing endpoints. A sent report is reached only by signing in
 * (password account, or reference code + PIN). The X-Reference-Code header
 * only works while an anonymous report is still a draft.
 */
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Post()
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60 * 60_000 } })
  create(@Body() dto: ReportFieldsDto, @CurrentUser() user?: AuthUser) {
    return this.reports.createDraft(dto, user);
  }

  @Get('mine')
  mine(@CurrentUser() me: AuthUser) {
    return this.reports.listMine(me.id);
  }

  /** Secure chat: every conversation of this account, one per report + institution. */
  @Get('conversations')
  conversations(@CurrentUser() me: AuthUser) {
    return this.reports.conversations(me.id);
  }

  /** First-time PIN for a sent report that has no account yet. */
  @Post('claim')
  @Public()
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  claim(@Body() dto: ClaimReferenceDto) {
    return this.reports.claim(dto.referenceCode, dto.pin);
  }

  @Post('assisted')
  @Roles(Role.ADMIN_REPRESENTATIVE)
  createAssisted(@Body() dto: CreateAssistedReportDto, @CurrentUser() me: AuthUser) {
    return this.reports.createAssisted(dto, me);
  }

  @Get('assisted')
  @Roles(Role.ADMIN_REPRESENTATIVE)
  listAssisted(@CurrentUser() me: AuthUser) {
    return this.reports.listAssisted(me.id);
  }

  @Get(':id')
  @Public() // drafts only, for the code holder; sent reports need sign-in (see findAccessible)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  async get(
    @Param('id', ParseUUIDPipe) id: string,
    @Headers(REFERENCE_HEADER) code?: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.reports.view(await this.reports.findAccessible(id, accessor(user, code)));
  }

  @Patch(':id')
  @Public()
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReportFieldsDto,
    @Headers(REFERENCE_HEADER) code?: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.reports.updateDraft(id, dto, accessor(user, code));
  }

  @Delete(':id')
  @Public()
  remove(@Param('id', ParseUUIDPipe) id: string, @Headers(REFERENCE_HEADER) code?: string, @CurrentUser() user?: AuthUser) {
    return this.reports.deleteDraft(id, accessor(user, code));
  }

  @Post(':id/submit')
  @Public()
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60 * 60_000 } })
  submit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitReportDto,
    @Headers(REFERENCE_HEADER) code?: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.reports.submit(id, dto, accessor(user, code));
  }

  @Post(':id/recipients')
  @Throttle({ default: { limit: 5, ttl: 60 * 60_000 } })
  addRecipients(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddRecipientsDto,
    @Headers(REFERENCE_HEADER) code?: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.reports.addRecipients(id, dto, accessor(user, code));
  }

  @Post(':id/recipients/:recipientId/messages')
  @Throttle({ default: { limit: 20, ttl: 60 * 60_000 } })
  message(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('recipientId', ParseUUIDPipe) recipientId: string,
    @Body() dto: MessageDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.reports.survivorMessage(id, recipientId, dto.body, { user });
  }

  @Get(':id/recipients/:recipientId/messages')
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  chat(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('recipientId', ParseUUIDPipe) recipientId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.reports.chatMessages(id, recipientId, { user });
  }

  @Post(':id/recipients/:recipientId/attachments')
  @Throttle({ default: { limit: 20, ttl: 60 * 60_000 } })
  @UseInterceptors(FileInterceptor('file', uploadOptions))
  chatFile(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('recipientId', ParseUUIDPipe) recipientId: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body('caption') caption: string | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return this.reports.survivorAttachment(id, recipientId, file, typeof caption === 'string' ? caption : '', { user });
  }

  @Get(':id/recipients/:recipientId/messages/:messageId/file')
  async chatFileDownload(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('recipientId', ParseUUIDPipe) recipientId: string,
    @Param('messageId', ParseUUIDPipe) messageId: string,
    @Res({ passthrough: true }) res: Response,
    @CurrentUser() user: AuthUser,
  ) {
    const { m, data } = await this.reports.readAttachment(id, recipientId, messageId, { user });
    return sendFile(res, data, m.attachmentMime ?? 'application/octet-stream', m.attachmentName ?? 'file');
  }

  @Put(':id/recipients/:recipientId/contact')
  @Throttle({ default: { limit: 20, ttl: 60 * 60_000 } })
  shareContact(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('recipientId', ParseUUIDPipe) recipientId: string,
    @Body() dto: ContactCardDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.reports.shareContact(id, recipientId, dto, { user });
  }

  @Delete(':id/recipients/:recipientId/contact')
  withdrawContact(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('recipientId', ParseUUIDPipe) recipientId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.reports.withdrawContact(id, recipientId, { user });
  }

  @Post(':id/recipients/:recipientId/meetings')
  @Throttle({ default: { limit: 20, ttl: 60 * 60_000 } })
  proposeMeeting(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('recipientId', ParseUUIDPipe) recipientId: string,
    @Body() dto: ProposeMeetingDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.reports.proposeMeeting(id, recipientId, dto, { user });
  }

  @Post(':id/recipients/:recipientId/meetings/:meetingId/:action')
  @HttpCode(200)
  answerMeeting(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('recipientId', ParseUUIDPipe) recipientId: string,
    @Param('meetingId', ParseUUIDPipe) meetingId: string,
    @Param('action', meetingAction) action: MeetingAction,
    @CurrentUser() user: AuthUser,
  ) {
    return this.reports.answerMeeting(id, recipientId, meetingId, action, { user });
  }

  @Post(':id/evidence')
  @Public()
  @Throttle({ default: { limit: 20, ttl: 60 * 60_000 } })
  @UseInterceptors(FileInterceptor('file', uploadOptions))
  addEvidence(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Headers(REFERENCE_HEADER) code?: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.reports.addEvidence(id, file, accessor(user, code));
  }

  @Delete(':id/evidence/:evidenceId')
  @Public()
  removeEvidence(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('evidenceId', ParseUUIDPipe) evidenceId: string,
    @Headers(REFERENCE_HEADER) code?: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.reports.removeEvidence(id, evidenceId, accessor(user, code));
  }

  @Get(':id/evidence/:evidenceId')
  @Public()
  async downloadEvidence(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('evidenceId', ParseUUIDPipe) evidenceId: string,
    @Res({ passthrough: true }) res: Response,
    @Headers(REFERENCE_HEADER) code?: string,
    @CurrentUser() user?: AuthUser,
  ) {
    const { ev, data } = await this.reports.readEvidence(id, evidenceId, accessor(user, code));
    return sendFile(res, data, ev.mimeType, ev.originalName);
  }
}

/** Focal person inbox: reports sent to their institution only. */
@Controller('institution/reports')
export class InstitutionReportsController {
  constructor(private readonly service: InstitutionReportsService) {}

  @Get()
  @Roles(Role.FOCAL_PERSON)
  list(@CurrentUser() me: AuthUser, @Query() q: InstitutionReportQueryDto) {
    return this.service.list(me, q.status);
  }

  @Get(':id')
  @Roles(Role.FOCAL_PERSON)
  open(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return this.service.open(id, me);
  }

  @Post(':id/status')
  @Roles(Role.FOCAL_PERSON)
  @HttpCode(200)
  status(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateStatusDto, @CurrentUser() me: AuthUser) {
    return this.service.updateStatus(id, dto, me);
  }

  @Post(':id/messages')
  @Roles(Role.FOCAL_PERSON)
  message(@Param('id', ParseUUIDPipe) id: string, @Body() dto: MessageDto, @CurrentUser() me: AuthUser) {
    return this.service.message(id, dto.body, me);
  }

  @Get(':id/messages')
  @Roles(Role.FOCAL_PERSON)
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  chat(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return this.service.chatMessages(id, me);
  }

  @Post(':id/attachments')
  @Roles(Role.FOCAL_PERSON)
  @UseInterceptors(FileInterceptor('file', uploadOptions))
  chatFile(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body('caption') caption: string | undefined,
    @CurrentUser() me: AuthUser,
  ) {
    return this.service.attachment(id, file, typeof caption === 'string' ? caption : '', me);
  }

  @Get(':id/messages/:messageId/file')
  @Roles(Role.FOCAL_PERSON)
  async chatFileDownload(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('messageId', ParseUUIDPipe) messageId: string,
    @CurrentUser() me: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { m, data } = await this.service.readAttachment(id, messageId, me);
    return sendFile(res, data, m.attachmentMime ?? 'application/octet-stream', m.attachmentName ?? 'file');
  }

  /** The survivor's contact card. Every view is written to the audit log. */
  @Get(':id/contact')
  @Roles(Role.FOCAL_PERSON)
  contact(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return this.service.readContact(id, me);
  }

  @Post(':id/meetings')
  @Roles(Role.FOCAL_PERSON)
  proposeMeeting(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ProposeMeetingDto, @CurrentUser() me: AuthUser) {
    return this.service.proposeMeeting(id, dto, me);
  }

  @Post(':id/meetings/:meetingId/:action')
  @Roles(Role.FOCAL_PERSON)
  @HttpCode(200)
  answerMeeting(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('meetingId', ParseUUIDPipe) meetingId: string,
    @Param('action', meetingAction) action: MeetingAction,
    @CurrentUser() me: AuthUser,
  ) {
    return this.service.answerMeeting(id, meetingId, action, me);
  }

  @Get(':id/evidence/:evidenceId')
  @Roles(Role.FOCAL_PERSON)
  async evidence(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('evidenceId', ParseUUIDPipe) evidenceId: string,
    @CurrentUser() me: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { ev, data } = await this.service.readEvidence(id, evidenceId, me);
    return sendFile(res, data, ev.mimeType, ev.originalName);
  }
}

/** Institution managers: late-response alerts, with no report content. */
@Controller('admin/report-alerts')
export class ReportAlertsController {
  constructor(private readonly alerts: ReportAlertsService) {}

  @Get()
  @Roles(Role.INSTITUTION_MANAGER)
  list() {
    return this.alerts.listOverdue();
  }

  @Post(':id/follow-up')
  @Roles(Role.INSTITUTION_MANAGER)
  @Audit('report_alert.follow_up', 'ReportRecipient')
  followUp(@Param('id', ParseUUIDPipe) id: string, @Body() dto: FollowUpDto, @CurrentUser() me: AuthUser) {
    return this.alerts.followUp(id, dto.note, me);
  }
}
