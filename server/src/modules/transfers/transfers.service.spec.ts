import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Category } from '../../entities/category.entity.js';
import { Expense } from '../../entities/expense.entity.js';
import { Family } from '../../entities/family.entity.js';
import { Membership } from '../../entities/membership.entity.js';
import { User } from '../../entities/user.entity.js';
import { writeXlsx } from '../../workbook/xlsx.js';
import { TransfersService } from './transfers.service.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function workbook(rows: (string | number | null)[][]) {
  return writeXlsx([{ name: '2024', rows: [['', '', ...MONTHS], ...rows] }]).toString('base64');
}

describe('TransfersService', () => {
  let service: TransfersService;
  const memberships = { find: vi.fn(), findOne: vi.fn() };
  const categories = { find: vi.fn() };
  const families = { findOneByOrFail: vi.fn() };
  const expenses = { createQueryBuilder: vi.fn() };
  const users = { find: vi.fn() };
  const manager = {
    find: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn((_entity: unknown, value: object) => value),
    save: vi.fn(async (value: { id?: string }) => ({ id: value.id ?? 'saved-1', ...value })),
    createQueryBuilder: vi.fn(),
  };
  const dataSource = { transaction: vi.fn(), query: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    dataSource.transaction.mockImplementation(async (run: (current: typeof manager) => Promise<unknown>) => run(manager));
    manager.createQueryBuilder.mockReturnValue(chain([]));
    const moduleRef = await Test.createTestingModule({
      providers: [
        TransfersService,
        { provide: getRepositoryToken(Expense), useValue: expenses },
        { provide: getRepositoryToken(Category), useValue: categories },
        { provide: getRepositoryToken(Family), useValue: families },
        { provide: getRepositoryToken(Membership), useValue: memberships },
        { provide: getRepositoryToken(User), useValue: users },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();
    service = moduleRef.get(TransfersService);
  });

  it('refuses an import from a member', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'member-1', familyId: 'family-1', role: 'member' });
    await expect(service.import('member-1', { content: workbook([]), mapping: [] })).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('creates the missing category and a posted import, then skips the same month', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    families.findOneByOrFail.mockResolvedValue({ id: 'family-1', currency: 'EUR' });
    manager.find.mockResolvedValue([]);
    manager.save.mockImplementation(async (value: { id?: string; name?: string }) => ({
      id: value.name ? 'cat-1' : 'exp-1',
      ...value,
    }));

    const content = workbook([['Loyer', 'Daddy', 10]]);
    const first = await service.import('owner-1', { content, mapping: [{ label: 'Daddy', userId: 'member-1' }] });

    expect(first).toMatchObject({ created: 1, categoriesCreated: 1, skipped: 0 });
    expect(manager.save).toHaveBeenCalledWith(expect.objectContaining({ name: 'Loyer', direction: 'out', group: 'flexible' }));
    expect(manager.save).toHaveBeenCalledWith(
      expect.objectContaining({ amountMinor: 1000, note: 'import', status: 'posted', assigneeUserId: 'member-1', spentOn: '2024-01-01' }),
    );

    manager.createQueryBuilder.mockReturnValue(
      chain([{ categoryId: 'cat-1', assigneeUserId: 'member-1', spentOn: '2024-01-01', status: 'posted' }]),
    );
    const second = await service.import('owner-1', { content, mapping: [{ label: 'Daddy', userId: 'member-1' }] });
    expect(second.created).toBe(0);
    expect(second.skipped).toBe(1);
  });

  it('rejects an assignee that has no mapping', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    await expect(
      service.import('owner-1', { content: workbook([['Loyer', 'Mommy', 10]]), mapping: [{ label: 'Daddy', userId: null }] }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('posts the absolute deficit in January and leaves a positive year untouched', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    families.findOneByOrFail.mockResolvedValue({ id: 'family-1', currency: 'EUR' });
    dataSource.query.mockResolvedValueOnce([{ direction: 'out', total: '5000' }]);
    manager.findOne.mockResolvedValue(null);
    manager.createQueryBuilder.mockReturnValue(chain(null));

    const carried = await service.carry('owner-1', { year: 2024 });

    expect(carried).toMatchObject({ carried: true, already: false, balanceMinor: -5000, amountMinor: 5000 });
    expect(manager.save).toHaveBeenCalledWith(expect.objectContaining({ name: 'Deficit Annee Precedent', direction: 'out', group: 'flexible' }));
    expect(manager.save).toHaveBeenCalledWith(
      expect.objectContaining({ amountMinor: 5000, note: 'carry', assigneeUserId: null, spentOn: '2024-01-01' }),
    );

    dataSource.query.mockResolvedValueOnce([
      { direction: 'in', total: '8000' },
      { direction: 'out', total: '3000' },
    ]);
    await expect(service.carry('owner-1', { year: 2024 })).resolves.toMatchObject({ carried: false, amountMinor: 0 });
  });

  it('refuses a carry whose January is still in the future', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    await expect(service.carry('owner-1', { year: 2099 })).rejects.toThrow('Date is in the future');
  });
});

function chain(result: unknown) {
  const builder = {
    where: vi.fn(() => builder),
    andWhere: vi.fn(() => builder),
    getMany: vi.fn(async () => (Array.isArray(result) ? result : [])),
    getOne: vi.fn(async () => (Array.isArray(result) ? null : result)),
  };
  return builder;
}
