import {
  Body,
  Controller,
  Get,
  HttpCode,
  Module,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Response } from 'express';
import { Audit, AuthUser, CurrentUser, Public, Roles } from '../../common/decorators';
import { FundTxStatus, Role } from '../../common/enums';
import { ReportRecipient } from '../reports/entities/report-recipient.entity';
import { Report } from '../reports/entities/report.entity';
import { uploadOptions } from '../reports/reports.controller';
import { DonationApplication, DonationDocument, FundTransaction } from './donations.entities';
import {
  ApplicationQueryDto,
  ApplyDto,
  AssignDto,
  ContributeDto,
  DecisionDto,
  PayDto,
  RecordIncomeDto,
  VerifyDto,
} from './donations.dto';
import { DonationsService } from './donations.service';

@Controller('donations')
class DonationsController {
  constructor(private readonly donations: DonationsService) {}

  @Get('fund')
  @Public()
  fund() {
    return this.donations.fundSummary();
  }

  @Post('fund/contribute')
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60 * 60_000 } })
  contribute(@Body() dto: ContributeDto, @CurrentUser() user?: AuthUser) {
    return this.donations.contribute(dto, user);
  }

  @Post('applications')
  @Throttle({ default: { limit: 5, ttl: 24 * 60 * 60_000 } })
  apply(@CurrentUser() me: AuthUser, @Body() dto: ApplyDto) {
    return this.donations.apply(me, dto);
  }

  @Get('applications/mine')
  mine(@CurrentUser() me: AuthUser) {
    return this.donations.mine(me);
  }

  @Post('applications/:id/documents')
  @UseInterceptors(FileInterceptor('file', uploadOptions))
  addDocument(
    @CurrentUser() me: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    return this.donations.addDocument(me, id, file);
  }
}

@Controller('admin/donations')
class DonationsAdminController {
  constructor(private readonly donations: DonationsService) {}

  @Get('applications')
  @Roles(Role.DONATION_OFFICER, Role.SOCIAL_WORKER)
  list(@CurrentUser() me: AuthUser, @Query() q: ApplicationQueryDto) {
    return this.donations.listForStaff(me, q.status);
  }

  @Get('applications/:id')
  @Roles(Role.DONATION_OFFICER, Role.SOCIAL_WORKER)
  get(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return this.donations.getStaffView(id, me);
  }

  @Get('applications/:id/documents/:docId')
  @Roles(Role.DONATION_OFFICER, Role.SOCIAL_WORKER)
  async document(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('docId', ParseUUIDPipe) docId: string,
    @CurrentUser() me: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { doc, data } = await this.donations.readDocument(id, docId, me);
    res.set({
      'Content-Type': doc.mimeType,
      'Content-Disposition': `attachment; filename="${encodeURIComponent(doc.originalName)}"`,
      'Cache-Control': 'no-store',
    });
    return new StreamableFile(data);
  }

  @Post('applications/:id/assign')
  @Roles(Role.DONATION_OFFICER)
  @HttpCode(200)
  @Audit('donation.assign', 'DonationApplication')
  assign(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AssignDto, @CurrentUser() me: AuthUser) {
    return this.donations.assign(id, dto.socialWorkerId, me);
  }

  @Post('applications/:id/verify')
  @Roles(Role.SOCIAL_WORKER)
  @HttpCode(200)
  @Audit('donation.verify', 'DonationApplication')
  verify(@Param('id', ParseUUIDPipe) id: string, @Body() dto: VerifyDto, @CurrentUser() me: AuthUser) {
    return this.donations.verify(id, dto, me);
  }

  @Post('applications/:id/approve')
  @Roles(Role.DONATION_OFFICER)
  @HttpCode(200)
  @Audit('donation.approve', 'DonationApplication')
  approve(@Param('id', ParseUUIDPipe) id: string, @Body() dto: DecisionDto, @CurrentUser() me: AuthUser) {
    return this.donations.approve(id, dto, me);
  }

  @Post('applications/:id/reject')
  @Roles(Role.DONATION_OFFICER)
  @HttpCode(200)
  @Audit('donation.reject', 'DonationApplication')
  reject(@Param('id', ParseUUIDPipe) id: string, @Body() dto: DecisionDto, @CurrentUser() me: AuthUser) {
    return this.donations.reject(id, dto, me);
  }

  @Post('applications/:id/pay')
  @Roles(Role.DONATION_OFFICER)
  @HttpCode(200)
  @Audit('donation.pay', 'DonationApplication')
  pay(@Param('id', ParseUUIDPipe) id: string, @Body() dto: PayDto, @CurrentUser() me: AuthUser) {
    return this.donations.pay(id, dto, me);
  }

  @Get('transactions')
  @Roles(Role.DONATION_OFFICER)
  transactions() {
    return this.donations.listTransactions();
  }

  @Post('transactions/income')
  @Roles(Role.DONATION_OFFICER)
  @Audit('fund.record_income', 'FundTransaction')
  recordIncome(@Body() dto: RecordIncomeDto, @CurrentUser() me: AuthUser) {
    return this.donations.recordIncome(dto, me);
  }

  @Post('transactions/:id/confirm')
  @Roles(Role.DONATION_OFFICER)
  @HttpCode(200)
  @Audit('fund.confirm_contribution', 'FundTransaction')
  confirm(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return this.donations.setContributionStatus(id, FundTxStatus.CONFIRMED, me);
  }

  @Post('transactions/:id/cancel')
  @Roles(Role.DONATION_OFFICER)
  @HttpCode(200)
  @Audit('fund.cancel_contribution', 'FundTransaction')
  cancel(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return this.donations.setContributionStatus(id, FundTxStatus.CANCELLED, me);
  }

  /** Social workers the officer can assign. */
  @Get('social-workers')
  @Roles(Role.DONATION_OFFICER)
  socialWorkers() {
    return this.donations.socialWorkers();
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([DonationApplication, DonationDocument, FundTransaction, Report, ReportRecipient])],
  controllers: [DonationsController, DonationsAdminController],
  providers: [DonationsService],
})
export class DonationsModule {}
