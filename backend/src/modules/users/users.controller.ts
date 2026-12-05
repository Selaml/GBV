import { Body, Controller, ForbiddenException, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { Audit, AuthUser, CurrentUser, Roles } from '../../common/decorators';
import { Role } from '../../common/enums';
import {
  CreateFocalPersonDto,
  CreateStaffDto,
  ResetPasswordDto,
  SetActiveDto,
  UpdateRolesDto,
  UserListQueryDto,
} from './users.dto';
import { toPublicUser, UsersService } from './users.service';

/** Staff account management. Accounts for staff are created here only. */
@Controller('admin/users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @Roles(Role.SUPER_ADMIN)
  list(@Query() q: UserListQueryDto) {
    return this.users.list(q);
  }

  @Post('staff')
  @Roles(Role.SUPER_ADMIN)
  @Audit('user.create_staff', 'User')
  async createStaff(@Body() dto: CreateStaffDto) {
    return toPublicUser(await this.users.createStaff(dto));
  }

  /** Institution managers create focal person accounts for partner institutions. */
  @Post('focal-person')
  @Roles(Role.INSTITUTION_MANAGER, Role.SUPER_ADMIN)
  @Audit('user.create_focal_person', 'User')
  async createFocalPerson(@Body() dto: CreateFocalPersonDto) {
    const user = await this.users.createUser({
      username: dto.username,
      password: dto.temporaryPassword,
      roles: [Role.FOCAL_PERSON],
      institutionId: dto.institutionId,
      mustChangePassword: true,
    });
    return toPublicUser(user);
  }

  @Patch(':id/roles')
  @Roles(Role.SUPER_ADMIN)
  @Audit('user.update_roles', 'User')
  async updateRoles(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRolesDto,
    @CurrentUser() me: AuthUser,
  ) {
    if (id === me.id && !dto.roles.includes(Role.SUPER_ADMIN)) {
      throw new ForbiddenException('You cannot remove your own super admin role.');
    }
    return toPublicUser(await this.users.updateRoles(id, dto.roles, dto.institutionId));
  }

  /** Deactivate when someone leaves: access is removed immediately. */
  @Patch(':id/active')
  @Roles(Role.SUPER_ADMIN, Role.MODERATOR)
  @Audit('user.set_active', 'User')
  async setActive(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SetActiveDto, @CurrentUser() me: AuthUser) {
    if (id === me.id) throw new ForbiddenException('You cannot deactivate yourself.');
    const target = await this.users.getById(id);
    // Moderators may only block public users (community abuse), not staff.
    if (!me.roles.includes(Role.SUPER_ADMIN) && target.roles.some((r) => r !== Role.USER)) {
      throw new ForbiddenException('Only a super admin can change staff accounts.');
    }
    return toPublicUser(await this.users.setActive(id, dto.isActive));
  }

  @Post(':id/reset-password')
  @Roles(Role.SUPER_ADMIN)
  @Audit('user.reset_password', 'User')
  async resetPassword(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ResetPasswordDto) {
    await this.users.resetPassword(id, dto.temporaryPassword);
    return { ok: true };
  }

  @Post(':id/reset-2fa')
  @Roles(Role.SUPER_ADMIN)
  @Audit('user.reset_2fa', 'User')
  async resetTwoFactor(@Param('id', ParseUUIDPipe) id: string) {
    await this.users.resetTwoFactor(id);
    return { ok: true };
  }
}
