import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import type { AuthUser } from '../auth/auth-user.js';
import { CreateRecurrenceDto } from './dto/create-recurrence.dto.js';
import { GenerateRecurrencesDto } from './dto/generate-recurrences.dto.js';
import { RecurrencesService } from './recurrences.service.js';

@Controller('recurrences')
export class RecurrencesController {
  constructor(private readonly recurrences: RecurrencesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.recurrences.list(user.id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateRecurrenceDto) {
    return this.recurrences.create(user.id, dto);
  }

  @Post('generate')
  generate(@CurrentUser() user: AuthUser, @Body() dto: GenerateRecurrencesDto) {
    return this.recurrences.generate(user.id, dto.year, dto.month);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.recurrences.remove(user.id, id);
  }
}
