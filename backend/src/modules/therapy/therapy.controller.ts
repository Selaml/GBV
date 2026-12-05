import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseEnumPipe,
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
import { Audit, AuthUser, CurrentUser, Public, Roles } from '../../common/decorators';
import { ApplicationStatus, Role } from '../../common/enums';
import { AuditService } from '../audit/audit.service';
import { uploadOptions } from '../reports/reports.controller';
import { BookingsService } from './bookings.service';
import { GroupsService } from './groups.service';
import { TherapistsService } from './therapists.service';
import {
  CancelDto,
  CreateBookingDto,
  CreateGroupDto,
  CreateSlotsDto,
  JoinGroupDto,
  ScheduleGroupSessionDto,
  RescheduleDto,
  ReviewApplicationDto,
  TherapistApplicationDto,
  TherapistQueryDto,
  UpdateGroupDto,
  UpdateTherapistProfileDto,
} from './therapy.dto';


/** Public browsing + the therapist's own area. */
@Controller('therapists')
export class TherapistsController {
  constructor(
    private readonly therapists: TherapistsService,
    private readonly bookings: BookingsService,
    private readonly groups: GroupsService,
  ) {}

  @Get()
  @Public()
  browse(@Query() q: TherapistQueryDto) {
    return this.therapists.browse(q);
  }

  // ---- therapist's own area (declared before :id) ----

  @Post('apply')
  apply(@CurrentUser() me: AuthUser, @Body() dto: TherapistApplicationDto) {
    return this.therapists.apply(me, dto);
  }

  @Get('me/profile')
  myProfile(@CurrentUser() me: AuthUser) {
    return this.therapists.myProfile(me);
  }

  @Patch('me/profile')
  updateProfile(@CurrentUser() me: AuthUser, @Body() dto: UpdateTherapistProfileDto) {
    return this.therapists.updateMine(me, dto);
  }

  @Post('me/documents/:kind')
  @UseInterceptors(FileInterceptor('file', uploadOptions))
  uploadDocument(
    @CurrentUser() me: AuthUser,
    @Param('kind') kind: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    if (kind !== 'license' && kind !== 'id') throw new BadRequestException('Unknown document type.');
    return this.therapists.uploadDocument(me, kind, file);
  }

  @Get('me/slots')
  @Roles(Role.THERAPIST)
  mySlots(@CurrentUser() me: AuthUser) {
    return this.therapists.mySlots(me);
  }

  @Post('me/slots')
  @Roles(Role.THERAPIST)
  addSlots(@CurrentUser() me: AuthUser, @Body() dto: CreateSlotsDto) {
    return this.therapists.addSlots(me, dto);
  }

  @Delete('me/slots/:slotId')
  @Roles(Role.THERAPIST)
  removeSlot(@CurrentUser() me: AuthUser, @Param('slotId', ParseUUIDPipe) slotId: string) {
    return this.therapists.removeSlot(me, slotId);
  }

  @Get('me/bookings')
  @Roles(Role.THERAPIST)
  myBookings(@CurrentUser() me: AuthUser) {
    return this.bookings.forTherapist(me);
  }

  @Get('me/bookings/:id/join')
  @Roles(Role.THERAPIST)
  join(@CurrentUser() me: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.bookings.therapistJoin(me, id);
  }

  @Post('me/bookings/:id/complete')
  @Roles(Role.THERAPIST)
  @HttpCode(200)
  complete(@CurrentUser() me: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.bookings.therapistComplete(me, id);
  }

  @Post('me/bookings/:id/cancel')
  @Roles(Role.THERAPIST)
  @HttpCode(200)
  cancel(@CurrentUser() me: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CancelDto) {
    return this.bookings.therapistCancel(me, id, dto.reason);
  }

  @Get('me/groups')
  @Roles(Role.THERAPIST)
  myGroups(@CurrentUser() me: AuthUser) {
    return this.groups.therapistGroups(me);
  }

  @Post('me/groups')
  @Roles(Role.THERAPIST)
  createGroup(@CurrentUser() me: AuthUser, @Body() dto: CreateGroupDto) {
    return this.groups.create(me, dto);
  }

  @Patch('me/groups/:id')
  @Roles(Role.THERAPIST)
  updateGroup(@CurrentUser() me: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateGroupDto) {
    return this.groups.update(me, id, dto);
  }

  @Post('me/groups/:id/sessions')
  @Roles(Role.THERAPIST)
  scheduleSession(@CurrentUser() me: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ScheduleGroupSessionDto) {
    return this.groups.scheduleSession(me, id, dto);
  }

  @Post('me/groups/:id/sessions/:sessionId/cancel')
  @Roles(Role.THERAPIST)
  @HttpCode(200)
  cancelSession(
    @CurrentUser() me: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ) {
    return this.groups.cancelSession(me, id, sessionId);
  }

  @Post('me/groups/:id/members/:membershipId/:action')
  @Roles(Role.THERAPIST)
  @HttpCode(200)
  decide(
    @CurrentUser() me: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('membershipId', ParseUUIDPipe) membershipId: string,
    @Param('action', new ParseEnumPipe({ approve: 'approve', reject: 'reject', remove: 'remove' }))
    action: 'approve' | 'reject' | 'remove',
  ) {
    return this.groups.decide(me, id, membershipId, action);
  }

  @Get(':id')
  @Public()
  profile(@Param('id', ParseUUIDPipe) id: string) {
    return this.therapists.publicProfile(id);
  }
}

/** Bookings need an account: a full account or a reference account (code + PIN). */
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Post()
  @Throttle({ default: { limit: 5, ttl: 60 * 60_000 } })
  create(@Body() dto: CreateBookingDto, @CurrentUser() me: AuthUser) {
    return this.bookings.create(dto, me);
  }

  @Get('mine')
  mine(@CurrentUser() me: AuthUser) {
    return this.bookings.mine(me);
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return this.bookings.get(id, me);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CancelDto, @CurrentUser() me: AuthUser) {
    return this.bookings.cancel(id, me, dto.reason);
  }

  @Post(':id/reschedule')
  @HttpCode(200)
  reschedule(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RescheduleDto, @CurrentUser() me: AuthUser) {
    return this.bookings.reschedule(id, dto.slotId, me);
  }

  @Get(':id/join')
  join(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return this.bookings.joinInfo(id, me);
  }
}

@Controller('groups')
export class GroupsController {
  constructor(private readonly groups: GroupsService) {}

  @Get()
  @Public()
  list() {
    return this.groups.listPublic();
  }

  @Get('mine')
  mine(@CurrentUser() me: AuthUser) {
    return this.groups.mine(me);
  }

  /** Details to join a live group session (host or approved member, from 15 minutes before). */
  @Get('sessions/:sessionId/join')
  joinSession(@Param('sessionId', ParseUUIDPipe) sessionId: string, @CurrentUser() me: AuthUser) {
    return this.groups.joinInfo(sessionId, me);
  }

  @Post(':id/join')
  join(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser, @Body() dto: JoinGroupDto) {
    return this.groups.join(id, me, dto.message);
  }

  @Post(':id/leave')
  @HttpCode(200)
  leave(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return this.groups.leave(id, me);
  }
}

/** Therapist manager: verification of license and ID. */
@Controller('admin/therapists')
export class TherapistsAdminController {
  constructor(
    private readonly therapists: TherapistsService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @Roles(Role.THERAPIST_MANAGER)
  list(@Query('status') status?: ApplicationStatus) {
    if (status && !Object.values(ApplicationStatus).includes(status)) throw new BadRequestException('Unknown status.');
    return this.therapists.listApplications(status);
  }

  @Get(':id/documents/:kind')
  @Roles(Role.THERAPIST_MANAGER)
  async document(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('kind') kind: string,
    @CurrentUser() me: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (kind !== 'license' && kind !== 'id') throw new BadRequestException('Unknown document type.');
    const data = await this.therapists.readDocument(id, kind);
    void this.audit.log(me, 'therapist.document_view', 'TherapistProfile', id, { kind });
    res.set({ 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="${kind}"`, 'Cache-Control': 'no-store' });
    return new StreamableFile(data);
  }

  @Post(':id/approve')
  @Roles(Role.THERAPIST_MANAGER)
  @HttpCode(200)
  @Audit('therapist.approve', 'TherapistProfile')
  approve(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ReviewApplicationDto, @CurrentUser() me: AuthUser) {
    return this.therapists.review(id, true, me, dto.note);
  }

  @Post(':id/reject')
  @Roles(Role.THERAPIST_MANAGER)
  @HttpCode(200)
  @Audit('therapist.reject', 'TherapistProfile')
  reject(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ReviewApplicationDto, @CurrentUser() me: AuthUser) {
    return this.therapists.review(id, false, me, dto.note);
  }
}
