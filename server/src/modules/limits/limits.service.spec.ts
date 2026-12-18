import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Category } from '../../entities/category.entity.js';
import { Expense } from '../../entities/expense.entity.js';
import { Membership } from '../../entities/membership.entity.js';
import { SpendingLimit } from '../../entities/spending-limit.entity.js';
import { LimitsService } from './limits.service.js';

describe('LimitsService', () => {
  let service: LimitsService;
  const limits = {
    find: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn((value: Partial<SpendingLimit>) => value),
    save: vi.fn(async (value: Partial<SpendingLimit>) => ({ id: 'limit-1', alertPercent: 80, ...value })),
    remove: vi.fn(),
  };
  const categories = { find: vi.fn(), findOne: vi.fn() };
  const expenses = { createQueryBuilder: vi.fn() };
  const memberships = { findOne: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        LimitsService,
        { provide: getRepositoryToken(SpendingLimit), useValue: limits },
        { provide: getRepositoryToken(Category), useValue: categories },
        { provide: getRepositoryToken(Expense), useValue: expenses },
        { provide: getRepositoryToken(Membership), useValue: memberships },
      ],
    }).compile();
    service = moduleRef.get(LimitsService);
  });

  it('refuses a ceiling from a member', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'member-1', familyId: 'family-1', role: 'member' });
    await expect(
      service.create('member-1', { categoryId: 'cat-1', period: 'month', amountMinor: 10000 }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses a ceiling on income', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    categories.findOne.mockResolvedValue({ id: 'cat-1', familyId: 'family-1', direction: 'in', name: 'Salaire' });
    await expect(service.create('owner-1', { categoryId: 'cat-1', period: 'month', amountMinor: 10000 })).rejects.toThrow(
      'Limit is only for an outflow',
    );
  });

  it('marks the month as near at the alert share and over at the ceiling', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'member-1', familyId: 'family-1', role: 'member' });
    limits.find.mockResolvedValue([
      { id: 'limit-1', familyId: 'family-1', categoryId: 'cat-1', period: 'month', amountMinor: 10000, alertPercent: 80 },
    ]);
    categories.find.mockResolvedValue([{ id: 'cat-1', familyId: 'family-1', direction: 'out', name: 'Courses' }]);
    expenses.createQueryBuilder.mockReturnValue(chain([{ categoryId: 'cat-1', total: '8000' }]));

    const near = await service.list('member-1', '2026', '12');

    expect(near.items[0]).toMatchObject({ spentMinor: 8000, usedPercent: 80, status: 'near' });
    expect(expenses.createQueryBuilder).toHaveBeenCalledTimes(1);

    expenses.createQueryBuilder.mockReturnValue(chain([{ categoryId: 'cat-1', total: '10000' }]));
    const over = await service.list('member-1', '2026', '12');
    expect(over.items[0]?.status).toBe('over');
  });

  it('keeps a posted amount under the alert share inside the ceiling', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'member-1', familyId: 'family-1', role: 'member' });
    limits.find.mockResolvedValue([
      { id: 'limit-1', familyId: 'family-1', categoryId: 'cat-1', period: 'year', amountMinor: 10000, alertPercent: 80 },
    ]);
    categories.find.mockResolvedValue([{ id: 'cat-1', direction: 'out', name: 'Voyage' }]);
    const query = chain([{ categoryId: 'cat-1', total: '1000' }]);
    expenses.createQueryBuilder.mockReturnValue(query);

    const result = await service.list('member-1', '2026', '3');

    expect(result.items[0]).toMatchObject({ spentMinor: 1000, usedPercent: 10, status: 'ok' });
    expect(query.andWhere).toHaveBeenCalledWith('expense.status = :status', { status: 'posted' });
    expect(query.andWhere).toHaveBeenCalledWith('expense.spentOn >= :start', { start: '2026-01-01' });
    expect(query.andWhere).toHaveBeenCalledWith('expense.spentOn < :end', { end: '2027-01-01' });
  });

  it('rejects a second ceiling for the same category and period', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    categories.findOne.mockResolvedValue({ id: 'cat-1', direction: 'out', name: 'Courses' });
    categories.find.mockResolvedValue([{ id: 'cat-1', direction: 'out', name: 'Courses' }]);
    expenses.createQueryBuilder.mockReturnValue(chain([]));
    limits.save.mockRejectedValue({ code: '23505', constraint: 'UQ_spending_limits_family_category_period' });

    await expect(service.create('owner-1', { categoryId: 'cat-1', period: 'month', amountMinor: 5000 })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rejects a month outside the calendar', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'member-1', familyId: 'family-1', role: 'member' });
    await expect(service.list('member-1', '2026', '13')).rejects.toBeInstanceOf(BadRequestException);
  });
});

function chain(rows: { categoryId: string; total: string }[]) {
  const builder = {
    select: vi.fn(() => builder),
    addSelect: vi.fn(() => builder),
    where: vi.fn(() => builder),
    andWhere: vi.fn(() => builder),
    groupBy: vi.fn(() => builder),
    getRawMany: vi.fn(async () => rows),
  };
  return builder;
}
