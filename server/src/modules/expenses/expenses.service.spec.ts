import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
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
    orderBy: vi.fn().mockReturnThis(),
    addOrderBy: vi.fn().mockReturnThis(),
    getRawMany,
    getMany: vi.fn(),
  };
  const expenses = {
    createQueryBuilder: vi.fn(() => query),
    create: vi.fn((value) => value),
    save: vi.fn(),
    find: vi.fn().mockResolvedValue([]),
    findOne: vi.fn(),
    update: vi.fn(),
  };
  const families = { findOneByOrFail: vi.fn() };
  const memberships = { findOne: vi.fn() };
  const categories = { findOne: vi.fn() };
  const layouts = { findOne: vi.fn() };
  const service = new ExpensesService(
    expenses as never,
    families as never,
    memberships as never,
    categories as never,
    layouts as never,
  );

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

  it('filters the ledger and rejects another household category', async () => {
    memberships.findOne.mockResolvedValue({ familyId: 'family-1' });
    categories.findOne.mockResolvedValue({ id: 'salary', familyId: 'family-1' });
    families.findOneByOrFail.mockResolvedValue({ currency: 'EUR' });
    getRawMany.mockResolvedValue([]);

    await service.ledger('user-1', 2026, { categoryId: '11111111-1111-4111-8111-111111111111', assignee: 'general' });

    expect(query.andWhere).toHaveBeenCalledWith('expense.assigneeUserId IS NULL');
    expect(query.andWhere).toHaveBeenCalledWith(expect.stringContaining('expense.categoryId = :categoryId'), expect.any(Object));

    categories.findOne.mockResolvedValue(null);
    await expect(service.ledger('user-1', 2026, { categoryId: '22222222-2222-4222-8222-222222222222' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.ledger('user-1', 2026, { assignee: 'nope' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a user without a household', async () => {
    memberships.findOne.mockResolvedValue(null);
    await expect(service.ledger('user-1', 2026)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('posts a subcategory amount for the member placed on it', async () => {
    memberships.findOne.mockResolvedValue({ familyId: 'family-1', userId: 'member-1' });
    categories.findOne.mockResolvedValue({ id: 'child-1', parentId: 'root-1' });
    layouts.findOne.mockResolvedValue({ categoryId: 'child-1', memberUserId: 'member-1' });
    families.findOneByOrFail.mockResolvedValue({ currency: 'EUR' });
    expenses.save.mockImplementation(async (value) => ({ id: 'expense-1', ...value }));

    const created = await service.create('member-1', {
      categoryId: 'child-1',
      amountMinor: 1250,
      spentOn: '2020-03-01',
      assigneeUserId: 'member-1',
    });

    expect(created).toMatchObject({
      id: 'expense-1',
      categoryId: 'child-1',
      assigneeUserId: 'member-1',
      amountMinor: 1250,
      currency: 'EUR',
      spentOn: '2020-03-01',
      status: 'posted',
    });
  });

  it('refuses the common pot and another member row', async () => {
    memberships.findOne.mockResolvedValue({ familyId: 'family-1' });
    categories.findOne.mockResolvedValue({ id: 'child-1', parentId: 'root-1' });

    await expect(
      service.create('user-1', { categoryId: 'child-1', amountMinor: 500, spentOn: '2020-03-01' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.create('user-1', {
        categoryId: 'child-1',
        amountMinor: 500,
        spentOn: '2020-03-01',
        assigneeUserId: 'member-2',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses a member who is not placed on the subcategory', async () => {
    memberships.findOne.mockResolvedValue({ familyId: 'family-1' });
    categories.findOne.mockResolvedValue({ id: 'child-1', parentId: 'root-1' });
    layouts.findOne.mockResolvedValue(null);

    await expect(
      service.create('user-1', {
        categoryId: 'child-1',
        amountMinor: 500,
        spentOn: '2020-03-01',
        assigneeUserId: 'user-1',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses a root category', async () => {
    memberships.findOne.mockResolvedValue({ familyId: 'family-1' });
    categories.findOne.mockResolvedValue({ id: 'root-1', parentId: null });
    await expect(
      service.create('user-1', { categoryId: 'root-1', amountMinor: 500, spentOn: '2020-03-01' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a missing category', async () => {
    memberships.findOne.mockResolvedValue({ familyId: 'family-1' });
    categories.findOne.mockResolvedValue(null);
    await expect(
      service.create('user-1', { categoryId: 'missing', amountMinor: 500, spentOn: '2020-03-01' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses a future date', async () => {
    memberships.findOne.mockResolvedValue({ familyId: 'family-1' });
    await expect(
      service.create('user-1', { categoryId: 'child-1', amountMinor: 500, spentOn: '2999-01-01' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('replaces the posted amount of the same cell', async () => {
    memberships.findOne.mockResolvedValue({ familyId: 'family-1' });
    categories.findOne.mockResolvedValue({ id: 'child-1', parentId: 'root-1' });
    layouts.findOne.mockResolvedValue({ categoryId: 'child-1', memberUserId: 'user-1' });
    families.findOneByOrFail.mockResolvedValue({ currency: 'EUR' });
    expenses.find.mockResolvedValueOnce([
      { id: 'old', amountMinor: 1000, spentOn: '2020-03-15', categoryId: 'child-1', assigneeUserId: 'user-1', currency: 'EUR' },
    ]);
    expenses.save.mockImplementation(async (value) => ({ id: 'expense-3', ...value }));

    const created = await service.create('user-1', {
      categoryId: 'child-1',
      amountMinor: 1500,
      spentOn: '2020-03-01',
      assigneeUserId: 'user-1',
    });

    expect(expenses.update).toHaveBeenCalledWith({ id: expect.anything() }, expect.objectContaining({ status: 'void' }));
    expect(created.amountMinor).toBe(1500);
  });

  it('clears the cell when the amount is zero', async () => {
    expenses.save.mockClear();
    expenses.update.mockClear();
    memberships.findOne.mockResolvedValue({ familyId: 'family-1' });
    categories.findOne.mockResolvedValue({ id: 'child-1', parentId: 'root-1' });
    layouts.findOne.mockResolvedValue({ categoryId: 'child-1', memberUserId: 'user-1' });
    families.findOneByOrFail.mockResolvedValue({ currency: 'EUR' });
    expenses.find.mockResolvedValueOnce([
      { id: 'old', amountMinor: 1000, spentOn: '2020-03-15', categoryId: 'child-1', assigneeUserId: 'user-1', currency: 'EUR' },
    ]);

    const cleared = await service.create('user-1', {
      categoryId: 'child-1',
      amountMinor: 0,
      spentOn: '2020-03-01',
      assigneeUserId: 'user-1',
    });

    expect(expenses.update).toHaveBeenCalledWith({ id: expect.anything() }, expect.objectContaining({ status: 'void' }));
    expect(expenses.save).not.toHaveBeenCalled();
    expect(cleared.amountMinor).toBe(0);
  });

  it('adds a journal movement without replacing the month cell', async () => {
    expenses.update.mockClear();
    expenses.save.mockClear();
    memberships.findOne.mockResolvedValue({ familyId: 'family-1', userId: 'member-1', role: 'member' });
    categories.findOne.mockResolvedValue({ id: 'child-1', parentId: 'root-1' });
    families.findOneByOrFail.mockResolvedValue({ currency: 'EUR' });
    expenses.save.mockImplementation(async (value) => ({ id: 'expense-9', ...value }));

    const created = await service.record('member-1', {
      categoryId: 'child-1',
      amountMinor: 500,
      spentOn: '2020-03-02',
      assigneeUserId: null,
      note: '  courses  ',
      entry: true,
    });

    expect(expenses.update).not.toHaveBeenCalled();
    expect(created).toMatchObject({
      id: 'expense-9',
      assigneeUserId: null,
      amountMinor: 500,
      note: 'courses',
      status: 'posted',
      authorUserId: 'member-1',
    });
  });

  it('refuses a journal movement of zero', async () => {
    memberships.findOne.mockResolvedValue({ familyId: 'family-1', userId: 'member-1', role: 'member' });
    await expect(
      service.record('member-1', { categoryId: 'child-1', amountMinor: 0, spentOn: '2020-03-02', entry: true }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a journal assignee outside the household', async () => {
    memberships.findOne.mockImplementation(async (options: { where?: { userId?: string } }) => {
      if (options.where?.userId === 'member-1') return { familyId: 'family-1', userId: 'member-1', role: 'member' };
      return null;
    });
    categories.findOne.mockResolvedValue({ id: 'child-1', parentId: 'root-1' });

    await expect(
      service.record('member-1', {
        categoryId: 'child-1',
        amountMinor: 500,
        spentOn: '2020-03-02',
        assigneeUserId: '11111111-1111-4111-8111-111111111111',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('lists the household and rejects another household category', async () => {
    memberships.findOne.mockResolvedValue({ familyId: 'family-1', userId: 'member-1', role: 'member' });
    query.getMany.mockResolvedValue([
      {
        id: 'expense-1',
        categoryId: 'child-1',
        authorUserId: 'member-1',
        assigneeUserId: null,
        amountMinor: 500,
        currency: 'EUR',
        spentOn: '2020-03-02',
        status: 'posted',
        note: 'courses',
        voidedAt: null,
      },
    ]);

    const rows = await service.list('member-1', { year: 2020, month: 3, assignee: 'general', status: 'posted' });

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ note: 'courses', assigneeUserId: null });
    expect(query.where).toHaveBeenCalledWith('expense.familyId = :familyId', { familyId: 'family-1' });
    expect(query.andWhere).toHaveBeenCalledWith('expense.assigneeUserId IS NULL');

    categories.findOne.mockResolvedValue(null);
    await expect(service.list('member-1', { categoryId: '22222222-2222-4222-8222-222222222222' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('voids a posted movement for its author and refuses a second void', async () => {
    memberships.findOne.mockResolvedValue({ familyId: 'family-1', userId: 'user-1', role: 'member' });
    const posted = {
      id: 'expense-1',
      familyId: 'family-1',
      categoryId: 'child-1',
      authorUserId: 'user-1',
      assigneeUserId: 'user-1',
      amountMinor: 100,
      currency: 'EUR',
      spentOn: '2020-03-01',
      status: 'posted' as const,
      note: null,
      voidedAt: null,
    };
    expenses.findOne.mockResolvedValue(posted);
    expenses.save.mockImplementation(async (value) => value);

    const view = await service.void('user-1', 'expense-1');
    expect(view.status).toBe('void');
    expect(view.voidedAt).toEqual(expect.any(String));

    expenses.findOne.mockResolvedValue({ ...posted, status: 'void', voidedAt: new Date() });
    await expect(service.void('user-1', 'expense-1')).rejects.toBeInstanceOf(ConflictException);
  });

  it('lets the owner void and hides another household', async () => {
    memberships.findOne.mockResolvedValue({ familyId: 'family-1', userId: 'owner-1', role: 'owner' });
    expenses.findOne.mockResolvedValue({
      id: 'expense-2',
      familyId: 'family-1',
      categoryId: 'child-1',
      authorUserId: 'member-1',
      assigneeUserId: 'member-1',
      amountMinor: 100,
      currency: 'EUR',
      spentOn: '2020-03-01',
      status: 'posted',
      note: null,
      voidedAt: null,
    });
    expenses.save.mockImplementation(async (value) => value);
    await expect(service.void('owner-1', 'expense-2')).resolves.toMatchObject({ status: 'void' });

    memberships.findOne.mockResolvedValue({ familyId: 'family-1', userId: 'member-2', role: 'member' });
    expenses.findOne.mockResolvedValue({
      id: 'expense-2',
      familyId: 'family-1',
      categoryId: 'child-1',
      authorUserId: 'member-1',
      assigneeUserId: 'member-1',
      amountMinor: 100,
      currency: 'EUR',
      spentOn: '2020-03-01',
      status: 'posted',
      note: null,
      voidedAt: null,
    });
    await expect(service.void('member-2', 'expense-2')).rejects.toBeInstanceOf(ForbiddenException);

    expenses.findOne.mockResolvedValue({
      id: 'expense-3',
      familyId: 'family-2',
      status: 'posted',
      authorUserId: 'member-2',
    });
    await expect(service.void('member-2', 'expense-3')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses an outsider', async () => {
    memberships.findOne.mockResolvedValue({ familyId: 'family-1' });
    categories.findOne.mockResolvedValue({ id: 'child-1', parentId: 'root-1' });
    await expect(
      service.create('user-1', {
        categoryId: 'child-1',
        amountMinor: 500,
        spentOn: '2020-03-01',
        assigneeUserId: 'outsider',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
