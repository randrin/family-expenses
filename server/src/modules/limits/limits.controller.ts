import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import type { AuthUser } from '../auth/auth-user.js';
import { CreateSpendingLimitDto } from './dto/create-spending-limit.dto.js';
import { UpdateSpendingLimitDto } from './dto/update-spending-limit.dto.js';
import { LimitsService } from './limits.service.js';

@Controller('limits')
export class LimitsController {
  constructor(private readonly limits: LimitsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query('year') year?: string, @Query('month') month?: string) {
    return this.limits.list(user.id, year, month);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateSpendingLimitDto) {
    return this.limits.create(user.id, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateSpendingLimitDto) {
    return this.limits.update(user.id, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.limits.remove(user.id, id);
  }
}
