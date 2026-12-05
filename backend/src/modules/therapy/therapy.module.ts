import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HelpModule } from '../help/help.module';
import { BookingsService } from './bookings.service';
import { GroupsService } from './groups.service';
import { SessionGateway } from './session.gateway';
import {
  BookingsController,
  GroupsController,
  TherapistsAdminController,
  TherapistsController,
} from './therapy.controller';
import { AvailabilitySlot, Booking, GroupMembership, GroupSession, SupportGroup, TherapistProfile } from './therapy.entities';
import { TherapistsService } from './therapists.service';

@Module({
  imports: [HelpModule, TypeOrmModule.forFeature([TherapistProfile, AvailabilitySlot, Booking, SupportGroup, GroupMembership, GroupSession])],
  controllers: [TherapistsController, BookingsController, GroupsController, TherapistsAdminController],
  providers: [TherapistsService, BookingsService, GroupsService, SessionGateway],
  exports: [TherapistsService],
})
export class TherapyModule {}
