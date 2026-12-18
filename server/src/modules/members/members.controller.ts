import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import type { AuthUser } from '../auth/auth-user.js';
import { CreateChildDto } from './dto/create-child.dto.js';
import { MembersService } from './members.service.js';

@Controller('families/current/members')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.members.list(user.id);
  }

  @Post('children')
  createChild(@CurrentUser() user: AuthUser, @Body() dto: CreateChildDto) {
    return this.members.createChild(user.id, dto);
  }

  @Delete(':userId')
  remove(@CurrentUser() user: AuthUser, @Param('userId', ParseUUIDPipe) userId: string) {
    return this.members.remove(user.id, userId);
  }
}
