import { Controller, Get, Query } from '@nestjs/common';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { Roles } from '../../common/decorators';
import { Role } from '../../common/enums';
import { PageQueryDto } from '../../common/pagination';
import { AuditService } from './audit.service';

class AuditQueryDto extends PageQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  action?: string;

  @IsOptional()
  @IsUUID()
  actorId?: string;
}

@Controller('admin/audit')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @Roles(Role.SUPER_ADMIN)
  list(@Query() q: AuditQueryDto) {
    return this.audit.list(q);
  }
}
