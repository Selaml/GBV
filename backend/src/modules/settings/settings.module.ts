import { BadRequestException, Body, Controller, Get, Global, Injectable, Module, Param, Put } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { IsDefined } from 'class-validator';
import { Column, Entity, PrimaryColumn, Repository, UpdateDateColumn } from 'typeorm';
import { Audit, Public, Roles } from '../../common/decorators';
import { Role } from '../../common/enums';

@Entity('site_settings')
export class SiteSetting {
  @PrimaryColumn({ type: 'varchar', length: 60 })
  key: string;

  @Column({ type: 'jsonb' })
  value: unknown;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

export interface EmergencyContact {
  label: string;
  number: string;
}

/** Keys anyone may read. Everything else is admin-only. */
export const PUBLIC_SETTING_KEYS = ['emergencyContacts', 'siteName'] as const;

export const DEFAULT_SETTINGS: Record<string, unknown> = {
  // Verify these numbers for each launch region before going live.
  emergencyContacts: [
    { label: 'Police', number: '991' },
    { label: 'Ambulance', number: '907' },
  ] satisfies EmergencyContact[],
  siteName: 'ለእሷ',
};

@Injectable()
export class SettingsService {
  constructor(@InjectRepository(SiteSetting) private readonly repo: Repository<SiteSetting>) {}

  async get<T>(key: string): Promise<T> {
    const row = await this.repo.findOne({ where: { key } });
    return (row?.value ?? DEFAULT_SETTINGS[key]) as T;
  }

  async set(key: string, value: unknown) {
    if (!(key in DEFAULT_SETTINGS)) throw new BadRequestException(`Unknown setting "${key}".`);
    if (key === 'emergencyContacts') {
      const ok =
        Array.isArray(value) &&
        value.every(
          (c) => c && typeof c.label === 'string' && typeof c.number === 'string' && c.label.length <= 60 && c.number.length <= 30,
        );
      if (!ok) throw new BadRequestException('Emergency contacts must be a list of { label, number }.');
    }
    if (key === 'siteName' && (typeof value !== 'string' || !value.trim() || value.length > 40)) {
      throw new BadRequestException('Site name must be 1–40 characters.');
    }
    await this.repo.save({ key, value });
    return { key, value };
  }

  async publicSettings() {
    const out: Record<string, unknown> = {};
    for (const k of PUBLIC_SETTING_KEYS) out[k] = await this.get(k);
    return out;
  }

  async all() {
    const rows = await this.repo.find();
    const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
    for (const r of rows) out[r.key] = r.value;
    return out;
  }
}

class SetSettingDto {
  @IsDefined()
  value: unknown;
}

@Controller('settings')
class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get('public')
  @Public()
  publicSettings() {
    return this.settings.publicSettings();
  }

  @Get()
  @Roles(Role.SUPER_ADMIN)
  all() {
    return this.settings.all();
  }

  @Put(':key')
  @Roles(Role.SUPER_ADMIN)
  @Audit('settings.update', 'SiteSetting')
  set(@Param('key') key: string, @Body() dto: SetSettingDto) {
    return this.settings.set(key, dto.value);
  }
}

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([SiteSetting])],
  controllers: [SettingsController],
  providers: [SettingsService],
  exports: [SettingsService],
})
export class SettingsModule {}
