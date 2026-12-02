import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, UseGuards } from '@nestjs/common';
import { SuperAdminGuard } from '../../common/guards/super-admin.guard.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import type { AuthUser } from '../auth/auth-user.js';
import { AdminService } from './admin.service.js';
import { UpdatePlatformRoleDto } from './dto/update-platform-role.dto.js';

@Controller('admin')
@UseGuards(SuperAdminGuard)
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('families')
  families(@CurrentUser() user: AuthUser) {
    return this.admin.listFamilies(user.id);
  }

  @Get('users')
  users(@CurrentUser() user: AuthUser) {
    return this.admin.listUsers(user.id);
  }

  @Patch('users/:userId/role')
  updateRole(
    @CurrentUser() user: AuthUser,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: UpdatePlatformRoleDto,
  ) {
    return this.admin.updateRole(user.id, userId, dto.platformRole);
  }
}
