import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Expense } from '../../entities/expense.entity.js';
import { Family } from '../../entities/family.entity.js';
import { Membership } from '../../entities/membership.entity.js';

export type LedgerCell = {
  categoryId: string;
  assigneeUserId: string | null;
  month: number;
  amountMinor: number;
};

export type LedgerView = {
  year: number;
  currency: string;
  cells: LedgerCell[];
};

type LedgerRaw = {
  categoryId: string;
  assigneeUserId: string | null;
  month: number | string;
  amountMinor: number | string;
};

@Injectable()
export class ExpensesService {
  constructor(
    @InjectRepository(Expense) private readonly expenses: Repository<Expense>,
    @InjectRepository(Family) private readonly families: Repository<Family>,
    @InjectRepository(Membership) private readonly memberships: Repository<Membership>,
  ) {}

  async ledger(userId: string, year: number): Promise<LedgerView> {
    const membership = await this.memberships.findOne({ where: { userId, leftAt: IsNull() } });
    if (!membership) throw new ForbiddenException('No active family');
    const family = await this.families.findOneByOrFail({ id: membership.familyId });
    const raw = await this.expenses
      .createQueryBuilder('expense')
      .select('expense.categoryId', 'categoryId')
      .addSelect('expense.assigneeUserId', 'assigneeUserId')
      .addSelect('EXTRACT(MONTH FROM expense.spentOn)::int', 'month')
      .addSelect('SUM(expense.amountMinor)::int', 'amountMinor')
      .where('expense.familyId = :familyId', { familyId: membership.familyId })
      .andWhere('expense.status = :status', { status: 'posted' })
      .andWhere('expense.spentOn >= :start', { start: `${year}-01-01` })
      .andWhere('expense.spentOn < :end', { end: `${year + 1}-01-01` })
      .groupBy('expense.categoryId')
      .addGroupBy('expense.assigneeUserId')
      .addGroupBy('EXTRACT(MONTH FROM expense.spentOn)')
      .getRawMany<LedgerRaw>();

    return {
      year,
      currency: family.currency,
      cells: raw.map((row) => ({
        categoryId: row.categoryId,
        assigneeUserId: row.assigneeUserId ?? null,
        month: Number(row.month),
        amountMinor: Number(row.amountMinor),
      })),
    };
  }
}
