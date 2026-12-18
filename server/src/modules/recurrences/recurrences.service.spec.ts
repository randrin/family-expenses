import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Category } from '../../entities/category.entity.js';
import { Expense } from '../../entities/expense.entity.js';
import { Family } from '../../entities/family.entity.js';
import { Membership } from '../../entities/membership.entity.js';
import { Recurrence } from '../../entities/recurrence.entity.js';
import { RecurrencesService } from './recurrences.service.js';

describe('RecurrencesService', () => {
  let service: RecurrencesService;
  const recurrences = {
    find: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn((value: Partial<Recurrence>) => value),
    save: vi.fn(async (value: Partial<Recurrence>) => ({ id: 'rec-1', ...value })),
    remove: vi.fn(),
  };
  const expenses = {
    create: vi.fn((value: Partial<Expense>) => value),
    save: vi.fn(async (value: Partial<Expense>) => ({ id: 'expense-1', ...value })),
    createQueryBuilder: vi.fn(),
  };
  const families = { findOneByOrFail: vi.fn(async () => ({ id: 'family-1', currency: 'EUR' })) };
  const categories = { findOne: vi.fn() };
  const memberships = { findOne: vi.fn() };
  const posted = {
    where: vi.fn().mockReturnThis(),
    andWhere: vi.fn().mockReturnThis(),
    getOne: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    posted.where.mockReturnThis();
    posted.andWhere.mockReturnThis();
    expenses.createQueryBuilder.mockReturnValue(posted);
    const moduleRef = await Test.createTestingModule({
      providers: [
        RecurrencesService,
        { provide: getRepositoryToken(Recurrence), useValue: recurrences },
        { provide: getRepositoryToken(Expense), useValue: expenses },
        { provide: getRepositoryToken(Family), useValue: families },
        { provide: getRepositoryToken(Category), useValue: categories },
        { provide: getRepositoryToken(Membership), useValue: memberships },
      ],
    }).compile();
    service = moduleRef.get(RecurrencesService);
  });

  it('creates a recurrence for the owner', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    categories.findOne.mockResolvedValue({ id: 'rent', familyId: 'family-1' });

    const result = await service.create('owner-1', {
      categoryId: 'rent',
      amountMinor: 125000,
      assigneeUserId: null,
      day: 5,
      startMonth: '2026-01',
      endMonth: '2026-12',
    });

    expect(result).toMatchObject({
      categoryId: 'rent',
      assigneeUserId: null,
      amountMinor: 125000,
      day: 5,
      startOn: '2026-01-01',
      endOn: '2026-12-01',
    });
  });

  it('refuses a recurrence from a member', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'member-1', familyId: 'family-1', role: 'member' });
    await expect(
      service.create('member-1', {
        categoryId: 'rent',
        amountMinor: 100,
        day: 1,
        startMonth: '2026-01',
        endMonth: '2026-02',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses an end month before the start', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    await expect(
      service.create('owner-1', {
        categoryId: 'rent',
        amountMinor: 100,
        day: 1,
        startMonth: '2026-06',
        endMonth: '2026-01',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(categories.findOne).not.toHaveBeenCalled();
  });

  it('returns 404 when the category is outside the household', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    categories.findOne.mockResolvedValue(null);
    await expect(
      service.create('owner-1', {
        categoryId: 'missing',
        amountMinor: 100,
        day: 1,
        startMonth: '2026-01',
        endMonth: '2026-01',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('generates one posted movement and skips the month that already exists', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    recurrences.find.mockResolvedValue([
      {
        id: 'rec-1',
        categoryId: 'rent',
        assigneeUserId: null,
        amountMinor: 80000,
        day: 31,
        startOn: '2026-02-01',
        endOn: '2026-02-01',
      },
    ]);
    posted.getOne.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'expense-1' });

    const first = await service.generate('owner-1', 2026, 2);
    const second = await service.generate('owner-1', 2026, 2);

    expect(first).toEqual({ created: 1, skipped: 0 });
    expect(second).toEqual({ created: 0, skipped: 1 });
    expect(expenses.save).toHaveBeenCalledTimes(1);
    expect(expenses.save).toHaveBeenCalledWith(
      expect.objectContaining({
        spentOn: '2026-02-28',
        amountMinor: 80000,
        recurrenceId: 'rec-1',
        authorUserId: 'owner-1',
        status: 'posted',
        assigneeUserId: null,
      }),
    );
  });

  it('skips an occurrence that is still in the future', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    recurrences.find.mockResolvedValue([
      {
        id: 'rec-1',
        categoryId: 'rent',
        assigneeUserId: null,
        amountMinor: 100,
        day: 1,
        startOn: '2027-01-01',
        endOn: '2027-01-01',
      },
    ]);

    await expect(service.generate('owner-1', 2027, 1)).resolves.toEqual({ created: 0, skipped: 1 });
    expect(expenses.save).not.toHaveBeenCalled();
  });

  it('counts a unique collision as already generated', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    recurrences.find.mockResolvedValue([
      {
        id: 'rec-1',
        categoryId: 'rent',
        assigneeUserId: null,
        amountMinor: 100,
        day: 3,
        startOn: '2026-03-01',
        endOn: '2026-03-01',
      },
    ]);
    posted.getOne.mockResolvedValue(null);
    expenses.save.mockRejectedValueOnce({ code: '23505' });

    await expect(service.generate('owner-1', 2026, 3)).resolves.toEqual({ created: 0, skipped: 1 });
  });

  it('deletes a recurrence for the owner and keeps generated movements', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    recurrences.findOne.mockResolvedValue({ id: 'rec-1', familyId: 'family-1' });

    await expect(service.remove('owner-1', 'rec-1')).resolves.toEqual({ removed: true });
    expect(recurrences.remove).toHaveBeenCalledWith({ id: 'rec-1', familyId: 'family-1' });
    expect(expenses.save).not.toHaveBeenCalled();
  });
});
