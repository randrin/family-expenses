import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { ExpensesService } from './expenses.service.js';

@Controller('expenses')
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get('ledger')
  ledger(@CurrentUser() user: AuthUser, @Query('year') year: string) {
    const parsed = Number(year);
    if (!Number.isInteger(parsed) || parsed < 2000 || parsed > 2100) {
      throw new BadRequestException('Year is invalid');
    }
    return this.expenses.ledger(user.id, parsed);
  }
}
