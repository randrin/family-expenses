import { Body, Controller, Get, Patch, Post, Put } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { CategoryLayoutsService } from './category-layouts.service.js';
import { CreateFamilyDto } from './dto/create-family.dto.js';
import { JoinFamilyDto } from './dto/join-family.dto.js';
import { ReplaceCategoryLayoutsDto } from './dto/replace-category-layouts.dto.js';
import { UpdateFamilyDto } from './dto/update-family.dto.js';
import { FamiliesService } from './families.service.js';

@Controller('families')
export class FamiliesController {
  constructor(
    private readonly families: FamiliesService,
    private readonly layouts: CategoryLayoutsService,
  ) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateFamilyDto) {
    return this.families.create(user.id, dto);
  }

  @Post('join')
  join(@CurrentUser() user: AuthUser, @Body() dto: JoinFamilyDto) {
    return this.families.join(user.id, dto.code);
  }

  @Get('current')
  current(@CurrentUser() user: AuthUser) {
    return this.families.current(user.id);
  }

  @Patch('current')
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateFamilyDto) {
    return this.families.update(user.id, dto);
  }

  @Post('current/leave')
  leave(@CurrentUser() user: AuthUser) {
    return this.families.leave(user.id);
  }

  @Get('current/category-layouts')
  layoutsOf(@CurrentUser() user: AuthUser) {
    return this.layouts.list(user.id);
  }

  @Put('current/category-layouts')
  replaceLayouts(@CurrentUser() user: AuthUser, @Body() dto: ReplaceCategoryLayoutsDto) {
    return this.layouts.replace(user.id, dto);
  }
}
