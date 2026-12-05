import { Body, Controller, Get, HttpCode, Module, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthUser, CurrentUser, Public, Roles } from '../../common/decorators';
import { Role } from '../../common/enums';
import { DonationApplication, FundTransaction } from '../donations/donations.entities';
import { CreateOfferDto, GrantTherapyDto, IssueVoucherDto, OfferActiveDto, RedeemDto, ReviewOfferDto } from './help.dto';
import { HELP_CATEGORIES, HelpCategory, OfferStatus, ServiceOffer, TherapyGrant, Voucher } from './help.entities';
import { HelpService } from './help.service';

/** Public: offer help without an account, and the transparency numbers. */
@Controller()
class HelpPublicController {
  constructor(private readonly help: HelpService) {}

  @Post('offers')
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60 * 60_000 } })
  offer(@Body() dto: CreateOfferDto, @CurrentUser() user?: AuthUser) {
    return this.help.createOffer(dto, user);
  }

  @Get('donations/impact')
  @Public()
  impact() {
    return this.help.impact();
  }

  /** Survivor: free therapy left and vouchers. */
  @Get('help/mine')
  mine(@CurrentUser() me: AuthUser) {
    return this.help.mine(me.id);
  }
}

/** Organisations manage their offer with the private link they got after approval. No account. */
@Controller('provider/:token')
class ProviderController {
  constructor(private readonly help: HelpService) {}

  @Get()
  @Public()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  view(@Param('token') token: string) {
    return this.help.providerView(token);
  }

  @Post('redeem')
  @Public()
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  redeem(@Param('token') token: string, @Body() dto: RedeemDto) {
    return this.help.redeem(token, dto.code);
  }

  @Post('active')
  @Public()
  @HttpCode(200)
  active(@Param('token') token: string, @Body() dto: OfferActiveDto) {
    return this.help.providerSetActive(token, dto.active);
  }
}

@Controller('admin')
class HelpAdminController {
  constructor(private readonly help: HelpService) {}

  @Get('offers')
  @Roles(Role.DONATION_OFFICER, Role.SOCIAL_WORKER)
  list(@Query('status') status?: OfferStatus) {
    return this.help.listOffers(status);
  }

  @Get('offers/available')
  @Roles(Role.DONATION_OFFICER, Role.SOCIAL_WORKER)
  available(@Query('category') category?: HelpCategory) {
    return this.help.availableOffers(category && HELP_CATEGORIES.includes(category) ? category : undefined);
  }

  @Post('offers/:id/approve')
  @Roles(Role.DONATION_OFFICER)
  @HttpCode(200)
  approve(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ReviewOfferDto, @CurrentUser() me: AuthUser) {
    return this.help.approveOffer(id, me, dto.note);
  }

  @Post('offers/:id/reject')
  @Roles(Role.DONATION_OFFICER)
  @HttpCode(200)
  reject(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ReviewOfferDto, @CurrentUser() me: AuthUser) {
    return this.help.rejectOffer(id, me, dto.note);
  }

  @Post('offers/:id/pause')
  @Roles(Role.DONATION_OFFICER)
  @HttpCode(200)
  pause(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return this.help.setOfferStatus(id, 'PAUSED', me);
  }

  @Post('offers/:id/resume')
  @Roles(Role.DONATION_OFFICER)
  @HttpCode(200)
  resume(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return this.help.setOfferStatus(id, 'APPROVED', me);
  }

  @Post('offers/:id/end')
  @Roles(Role.DONATION_OFFICER)
  @HttpCode(200)
  end(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return this.help.setOfferStatus(id, 'ENDED', me);
  }

  @Post('offers/:id/new-link')
  @Roles(Role.DONATION_OFFICER)
  @HttpCode(200)
  newLink(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return this.help.newLink(id, me);
  }

  @Get('donations/applications/:id/help')
  @Roles(Role.DONATION_OFFICER, Role.SOCIAL_WORKER)
  extras(@Param('id', ParseUUIDPipe) id: string) {
    return this.help.applicationExtras(id);
  }

  @Post('donations/applications/:id/therapy')
  @Roles(Role.DONATION_OFFICER)
  grant(@Param('id', ParseUUIDPipe) id: string, @Body() dto: GrantTherapyDto, @CurrentUser() me: AuthUser) {
    return this.help.grantTherapy(id, dto, me);
  }

  @Post('donations/applications/:id/vouchers')
  @Roles(Role.DONATION_OFFICER)
  voucher(@Param('id', ParseUUIDPipe) id: string, @Body() dto: IssueVoucherDto, @CurrentUser() me: AuthUser) {
    return this.help.issueVoucher(id, dto.offerId, me);
  }

  @Post('vouchers/:id/redeem')
  @Roles(Role.DONATION_OFFICER)
  @HttpCode(200)
  staffRedeem(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return this.help.staffRedeem(id, me);
  }

  @Post('vouchers/:id/cancel')
  @Roles(Role.DONATION_OFFICER)
  @HttpCode(200)
  cancel(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return this.help.cancelVoucher(id, me);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([ServiceOffer, Voucher, TherapyGrant, DonationApplication, FundTransaction])],
  controllers: [HelpPublicController, ProviderController, HelpAdminController],
  providers: [HelpService],
  exports: [HelpService],
})
export class HelpModule {}
