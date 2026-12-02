import { ForbiddenException } from '@nestjs/common';
import { ExpensesService } from './expenses.service.js';

describe('ExpensesService ledger', () => {
  const getRawMany = vi.fn();
  const query = {
    select: vi.fn().mockReturnThis(),
    addSelect: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    andWhere: vi.fn().mockReturnThis(),
    groupBy: vi.fn().mockReturnThis(),
    addGroupBy: vi.fn().mockReturnThis(),
    getRawMany,
  };
  const expenses = { createQueryBuilder: vi.fn(() => query) };
  const families = { findOneByOrFail: vi.fn() };
  const memberships = { findOne: vi.fn() };
  const service = new ExpensesService(expenses as never, families as never, memberships as never);

  it('sums posted movements of the year in cents', async () => {
    memberships.findOne.mockResolvedValue({ familyId: 'family-1' });
    families.findOneByOrFail.mockResolvedValue({ currency: 'EUR' });
    getRawMany.mockResolvedValue([
      { categoryId: 'salary', assigneeUserId: 'user-2', month: '3', amountMinor: '260000' },
    ]);

    const ledger = await service.ledger('user-1', 2026);

    expect(ledger).toEqual({
      year: 2026,
      currency: 'EUR',
      cells: [{ categoryId: 'salary', assigneeUserId: 'user-2', month: 3, amountMinor: 260000 }],
    });
    expect(query.andWhere).toHaveBeenCalledWith('expense.spentOn >= :start', { start: '2026-01-01' });
    expect(query.andWhere).toHaveBeenCalledWith('expense.spentOn < :end', { end: '2027-01-01' });
  });

  it('refuses a user without a household', async () => {
    memberships.findOne.mockResolvedValue(null);
    await expect(service.ledger('user-1', 2026)).rejects.toBeInstanceOf(ForbiddenException);
  });
});
