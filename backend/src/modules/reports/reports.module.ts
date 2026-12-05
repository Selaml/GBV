import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Institution } from '../institutions/institution.entity';
import { ReportEvidence } from './entities/report-evidence.entity';
import { ReportMeeting } from './entities/report-meeting.entity';
import { ReportMessage } from './entities/report-message.entity';
import { ReportRecipient } from './entities/report-recipient.entity';
import { ReportStatusEvent } from './entities/report-status-event.entity';
import { Report } from './entities/report.entity';
import { InstitutionReportsService } from './institution-reports.service';
import { ReportAlertsService } from './report-alerts.service';
import { ReportContactService } from './report-contact.service';
import { InstitutionReportsController, ReportAlertsController, ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { SpamService } from './spam.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Report,
      ReportRecipient,
      ReportStatusEvent,
      ReportMessage,
      ReportEvidence,
      ReportMeeting,
      Institution,
    ]),
  ],
  controllers: [ReportsController, InstitutionReportsController, ReportAlertsController],
  providers: [ReportsService, InstitutionReportsService, ReportAlertsService, ReportContactService, SpamService],
  exports: [ReportsService],
})
export class ReportsModule {}
