import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { Audit, Public, Roles } from '../../common/decorators';
import { Role } from '../../common/enums';
import {
  CreateInstitutionDto,
  InstitutionQueryDto,
  SuggestQueryDto,
  UpdateInstitutionDto,
} from './institutions.dto';
import { InstitutionsService } from './institutions.service';

@Controller('institutions')
export class InstitutionsController {
  constructor(private readonly institutions: InstitutionsService) {}

  @Get()
  @Public()
  list(@Query() q: InstitutionQueryDto) {
    return this.institutions.list(q);
  }

  @Get('suggest')
  @Public()
  suggest(@Query() q: SuggestQueryDto) {
    return this.institutions.suggest(q);
  }

  @Get(':id')
  @Public()
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.institutions.profile(id);
  }
}

@Controller('admin/institutions')
export class InstitutionsAdminController {
  constructor(private readonly institutions: InstitutionsService) {}

  @Get()
  @Roles(Role.DIRECTORY_MANAGER, Role.INSTITUTION_MANAGER, Role.SUPER_ADMIN, Role.ADMIN_REPRESENTATIVE)
  list(@Query() q: InstitutionQueryDto) {
    return this.institutions.list(q, true);
  }

  @Post()
  @Roles(Role.DIRECTORY_MANAGER, Role.INSTITUTION_MANAGER)
  @Audit('institution.create', 'Institution')
  create(@Body() dto: CreateInstitutionDto) {
    return this.institutions.create(dto);
  }

  @Patch(':id')
  @Roles(Role.DIRECTORY_MANAGER, Role.INSTITUTION_MANAGER)
  @Audit('institution.update', 'Institution')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateInstitutionDto) {
    return this.institutions.update(id, dto);
  }

  @Post(':id/verify')
  @Roles(Role.DIRECTORY_MANAGER, Role.INSTITUTION_MANAGER)
  @Audit('institution.verify', 'Institution')
  verify(@Param('id', ParseUUIDPipe) id: string) {
    return this.institutions.verify(id);
  }
}
