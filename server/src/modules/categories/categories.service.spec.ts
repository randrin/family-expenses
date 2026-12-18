import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { SALARY_CATEGORY_NAME, Category } from '../../entities/category.entity.js';
import { Membership } from '../../entities/membership.entity.js';
import { User } from '../../entities/user.entity.js';
import { CategoriesService } from './categories.service.js';

const createdAt = new Date('2026-03-01T10:00:00.000Z');
const updatedAt = new Date('2026-03-02T11:30:00.000Z');

describe('CategoriesService', () => {
  let service: CategoriesService;
  const categories = {
    find: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn((value: Partial<Category>) => value),
    save: vi.fn(async (value: Partial<Category>) => ({
      id: 'cat-1',
      parentId: null,
      createdByUserId: null,
      createdAt,
      updatedAt,
      ...value,
    })),
    remove: vi.fn(),
    count: vi.fn(async () => 0),
  };
  const memberships = { findOne: vi.fn() };
  const users = { find: vi.fn(async () => [{ id: 'owner-1', displayName: 'Ada' }]) };
  const dataSource = { query: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        CategoriesService,
        { provide: getRepositoryToken(Category), useValue: categories },
        { provide: getRepositoryToken(Membership), useValue: memberships },
        { provide: getRepositoryToken(User), useValue: users },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();
    service = moduleRef.get(CategoriesService);
  });

  it('lists the family categories for a member', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'member-1', familyId: 'family-1', role: 'member' });
    categories.find.mockResolvedValue([
      {
        id: 'salary',
        name: SALARY_CATEGORY_NAME,
        color: '#0f766e',
        direction: 'in',
        group: 'income',
        parentId: null,
        createdByUserId: 'owner-1',
        createdAt,
        updatedAt,
      },
    ]);

    const result = await service.list('member-1');

    expect(result).toEqual([
      {
        id: 'salary',
        name: SALARY_CATEGORY_NAME,
        color: '#0f766e',
        direction: 'in',
        group: 'income',
        parentId: null,
        createdByName: 'Ada',
        createdAt: createdAt.toISOString(),
        updatedAt: updatedAt.toISOString(),
      },
    ]);
  });

  it('hides categories without an active membership', async () => {
    memberships.findOne.mockResolvedValue(null);
    await expect(service.list('user-1')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('records the owner who creates an outflow', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });

    const result = await service.create('owner-1', {
      name: 'Loyer',
      color: '#112233',
      direction: 'out',
      group: 'fixed',
    });

    expect(result.createdByName).toBe('Ada');
    expect(result.direction).toBe('out');
    expect(categories.save).toHaveBeenCalledWith(
      expect.objectContaining({
        familyId: 'family-1',
        name: 'Loyer',
        direction: 'out',
        group: 'fixed',
        createdByUserId: 'owner-1',
      }),
    );
  });

  it('gives an income category the income group', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    await service.create('owner-1', { name: 'Salaire', color: '#112233', direction: 'in' });
    expect(categories.save).toHaveBeenCalledWith(expect.objectContaining({ direction: 'in', group: 'income' }));
  });

  it('defaults an outflow without a group to flexible', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    await service.create('owner-1', { name: 'Loyer', color: '#112233', direction: 'out' });
    expect(categories.save).toHaveBeenCalledWith(expect.objectContaining({ direction: 'out', group: 'flexible' }));
  });

  it('refuses creation from a member', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'member-1', familyId: 'family-1', role: 'member' });
    await expect(
      service.create('member-1', { name: 'Loyer', color: '#112233', direction: 'out' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('creates a subcategory with the parent direction', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    categories.findOne.mockResolvedValue({
      id: 'parent',
      familyId: 'family-1',
      parentId: null,
      direction: 'out',
      group: 'flexible',
      color: '#0f766e',
    });

    const result = await service.create('owner-1', {
      name: 'Courses',
      parentId: 'parent',
    });

    expect(result).toEqual(
      expect.objectContaining({
        name: 'Courses',
        color: '#0f766e',
        direction: 'out',
        group: 'flexible',
        parentId: 'parent',
        createdByName: 'Ada',
      }),
    );
    expect(categories.save).toHaveBeenCalledWith(expect.objectContaining({ color: '#0f766e', group: 'flexible' }));
  });

  it('refuses a subcategory whose direction differs from its parent', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    categories.findOne.mockResolvedValue({
      id: 'parent',
      familyId: 'family-1',
      parentId: null,
      direction: 'out',
    });

    await expect(
      service.create('owner-1', { name: 'Prime', color: '#112233', parentId: 'parent', direction: 'in' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('keeps the creator when a category is renamed', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    const category = {
      id: 'cat-1',
      familyId: 'family-1',
      parentId: null,
      direction: 'out' as const,
      group: 'fixed' as const,
      name: 'Loyer',
      color: '#112233',
      createdByUserId: 'owner-1',
      createdAt,
      updatedAt,
    };
    categories.findOne.mockResolvedValue(category);
    categories.find.mockResolvedValue([]);

    const result = await service.update('owner-1', 'cat-1', { name: 'Loyer maison' });

    expect(category.createdByUserId).toBe('owner-1');
    expect(result.name).toBe('Loyer maison');
    expect(result.createdByName).toBe('Ada');
  });

  it('refuses a subcategory of a subcategory', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    categories.findOne.mockResolvedValue({
      id: 'child',
      familyId: 'family-1',
      parentId: 'parent',
      direction: 'out',
    });

    await expect(
      service.create('owner-1', { name: 'Marché', color: '#112233', parentId: 'child' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses to delete a category that still has subcategories', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    categories.findOne.mockResolvedValue({ id: 'cat-1', familyId: 'family-1', name: 'Loyer', parentId: null });
    categories.count.mockResolvedValueOnce(1);

    await expect(service.remove('owner-1', 'cat-1')).rejects.toBeInstanceOf(ConflictException);
    expect(categories.remove).not.toHaveBeenCalled();
  });

  it('returns 404 when the category belongs to another family', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    categories.findOne.mockResolvedValue(null);
    await expect(service.update('owner-1', 'other', { name: 'Autre' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('refuses to delete a category that a movement still references', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    categories.findOne.mockResolvedValue({ id: 'cat-1', familyId: 'family-1', name: 'Loyer' });
    dataSource.query.mockResolvedValueOnce([{ rel: 'expenses' }]).mockResolvedValueOnce([{ found: 1 }]);

    await expect(service.remove('owner-1', 'cat-1')).rejects.toBeInstanceOf(ConflictException);
    expect(categories.remove).not.toHaveBeenCalled();
  });

  it('deletes a category that no movement references', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    categories.findOne.mockResolvedValue({ id: 'cat-1', familyId: 'family-1', name: 'Loyer' });
    dataSource.query.mockResolvedValueOnce([{ rel: null }]);

    await expect(service.remove('owner-1', 'cat-1')).resolves.toEqual({ removed: true });
    expect(categories.remove).toHaveBeenCalled();
  });
});
