import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Category } from '../../entities/category.entity.js';
import { CategoryLayout } from '../../entities/category-layout.entity.js';
import { Membership } from '../../entities/membership.entity.js';
import { CategoryLayoutsService } from './category-layouts.service.js';

describe('CategoryLayoutsService', () => {
  let service: CategoryLayoutsService;
  const layouts = { find: vi.fn(), remove: vi.fn() };
  const categories = { find: vi.fn() };
  const memberships = { find: vi.fn(), findOne: vi.fn() };
  const manager = {
    delete: vi.fn(),
    create: vi.fn((_entity: unknown, value: object) => value),
    save: vi.fn(),
  };
  const dataSource = {
    transaction: vi.fn(async (work: (current: typeof manager) => Promise<void>) => work(manager)),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        CategoryLayoutsService,
        { provide: getRepositoryToken(CategoryLayout), useValue: layouts },
        { provide: getRepositoryToken(Category), useValue: categories },
        { provide: getRepositoryToken(Membership), useValue: memberships },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();
    service = moduleRef.get(CategoryLayoutsService);
  });

  it('places several members on one subcategory', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    categories.find.mockResolvedValue([{ id: 'groceries', parentId: 'food' }]);
    memberships.find.mockResolvedValue([
      { userId: 'member-1', familyId: 'family-1' },
      { userId: 'member-2', familyId: 'family-1' },
    ]);
    layouts.find.mockResolvedValue([
      { categoryId: 'groceries', memberUserId: 'member-1' },
      { categoryId: 'groceries', memberUserId: 'member-2' },
    ]);

    const result = await service.replace('owner-1', {
      layouts: [
        { categoryId: 'groceries', memberUserId: 'member-1' },
        { categoryId: 'groceries', memberUserId: 'member-2' },
      ],
    });

    expect(manager.delete).toHaveBeenCalledWith(CategoryLayout, { familyId: 'family-1' });
    expect(manager.save).toHaveBeenCalledWith(CategoryLayout, [
      { familyId: 'family-1', categoryId: 'groceries', memberUserId: 'member-1' },
      { familyId: 'family-1', categoryId: 'groceries', memberUserId: 'member-2' },
    ]);
    expect(result.layouts).toEqual([
      { categoryId: 'groceries', memberUserId: 'member-1' },
      { categoryId: 'groceries', memberUserId: 'member-2' },
    ]);
  });

  it('refuses to place a top-level category', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    categories.find.mockResolvedValue([{ id: 'food', parentId: null }]);
    await expect(
      service.replace('owner-1', { layouts: [{ categoryId: 'food', memberUserId: 'member-1' }] }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a member outside the household', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    categories.find.mockResolvedValue([{ id: 'groceries', parentId: 'food' }]);
    memberships.find.mockResolvedValue([]);
    await expect(
      service.replace('owner-1', { layouts: [{ categoryId: 'groceries', memberUserId: 'outsider' }] }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a replacement from a member', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'member-1', familyId: 'family-1', role: 'member' });
    await expect(service.replace('member-1', { layouts: [] })).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('drops a layout when its member has left', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    layouts.find.mockResolvedValue([{ categoryId: 'salary', memberUserId: 'gone-1' }]);
    memberships.find.mockResolvedValue([{ userId: 'owner-1' }]);

    const result = await service.list('owner-1');

    expect(layouts.remove).toHaveBeenCalledWith([{ categoryId: 'salary', memberUserId: 'gone-1' }]);
    expect(result.layouts).toEqual([]);
  });
});
