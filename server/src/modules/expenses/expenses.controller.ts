import { BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { CreateExpenseDto } from './dto/create-expense.dto.js';
import { ListExpensesDto } from './dto/list-expenses.dto.js';
import { ExpensesService } from './expenses.service.js';

@Controller('expenses')
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateExpenseDto) {
    if (dto.entry) return this.expenses.record(user.id, dto);
    return this.expenses.create(user.id, dto);
  }

  @Post(':id/void')
  void(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.expenses.void(user.id, id);
  }

  @Get('ledger')
  ledger(
    @CurrentUser() user: AuthUser,
    @Query('year') year: string,
    @Query('categoryId') categoryId?: string,
    @Query('assignee') assignee?: string,
  ) {
    const parsed = Number(year);
    if (!Number.isInteger(parsed) || parsed < 2000 || parsed > 2100) {
      throw new BadRequestException('Year is invalid');
    }
    return this.expenses.ledger(user.id, parsed, {
      categoryId: categoryId || undefined,
      assignee: assignee || undefined,
    });
  }

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ListExpensesDto) {
    return this.expenses.list(user.id, query);
  }
}
