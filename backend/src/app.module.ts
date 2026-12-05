import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { HttpThrottlerGuard } from './common/guards/http-throttler.guard';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import configuration from './config/configuration';
import { AiModule } from './modules/ai/ai.service';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { CaptchaModule } from './modules/captcha/captcha.module';
import { ChatbotModule } from './modules/chatbot/chatbot.module';
import { CommunityModule } from './modules/community/community.module';
import { DonationsModule } from './modules/donations/donations.module';
import { EventsModule } from './modules/events/events.module';
import { GuidanceModule } from './modules/guidance/guidance.module';
import { HelpModule } from './modules/help/help.module';
import { InstitutionsModule } from './modules/institutions/institutions.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PrivacyModule } from './modules/privacy/privacy.module';
import { ReportsModule } from './modules/reports/reports.module';
import { SettingsModule } from './modules/settings/settings.module';
import { StatsModule } from './modules/stats/stats.module';
import { StorageModule } from './modules/storage/storage.module';
import { SupportServicesModule } from './modules/support-services/support-services.module';
import { TherapyModule } from './modules/therapy/therapy.module';
import { UsersModule } from './modules/users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        host: config.get<string>('db.host'),
        port: config.get<number>('db.port'),
        username: config.get<string>('db.username'),
        password: config.get<string>('db.password'),
        database: config.get<string>('db.name'),
        autoLoadEntities: true,
        synchronize: config.get<boolean>('db.sync'),
        logging: config.get<boolean>('db.logging'),
      }),
    }),
    ScheduleModule.forRoot(),
    // Default limit for every route; sensitive routes set stricter limits with @Throttle.
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 120 }]),
    // Shared infrastructure
    UsersModule,
    AuthModule,
    AuditModule,
    AiModule,
    CaptchaModule,
    StorageModule,
    NotificationsModule,
    SettingsModule,
    // Features
    InstitutionsModule,
    SupportServicesModule,
    GuidanceModule,
    ReportsModule,
    TherapyModule,
    DonationsModule,
    HelpModule,
    CommunityModule,
    EventsModule,
    ChatbotModule,
    StatsModule,
    PrivacyModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: HttpThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
