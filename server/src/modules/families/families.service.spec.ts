import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { SALARY_CATEGORY_NAME } from '../../entities/category.entity.js';
import { Family } from '../../entities/family.entity.js';
import { Membership } from '../../entities/membership.entity.js';
import { User } from '../../entities/user.entity.js';
import { AuthService } from '../auth/auth.service.js';
import { FamiliesService } from './families.service.js';

const createDto = {
  country: 'FR',
  address: '1 rue de la Paix',
  currency: 'EUR',
};

describe('FamiliesService', () => {
  let service: FamiliesService;
  const families = { findOne: vi.fn(), save: vi.fn(async (value: Family) => value) };
  const users = { findOne: vi.fn() };
  const memberships = {
    findOne: vi.fn(),
    create: vi.fn((value: Partial<Membership>) => value),
    save: vi.fn(async (value: Membership) => value),
    count: vi.fn(),
  };
  const manager = {
    create: vi.fn((_entity: unknown, value: object) => value),
    save: vi.fn(async (value: { id?: string }) => ({ id: value.id ?? 'family-1', ...value })),
    findOne: vi.fn().mockResolvedValue(null),
  };
  const dataSource = {
    transaction: vi.fn(async (run: (em: typeof manager) => Promise<Family>) => run(manager)),
    query: vi.fn(),
  };
  const auth = {
    refresh: vi.fn().mockResolvedValue({
      accessToken: 'new-token',
      user: { id: 'user-1', familyId: 'family-1', role: 'owner' },
    }),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    manager.findOne.mockResolvedValue(null);
    dataSource.transaction.mockImplementation(async (run: (em: typeof manager) => Promise<Family>) => run(manager));
    const moduleRef = await Test.createTestingModule({
      providers: [
        FamiliesService,
        { provide: getRepositoryToken(Family), useValue: families },
        { provide: getRepositoryToken(Membership), useValue: memberships },
        { provide: getRepositoryToken(User), useValue: users },
        { provide: DataSource, useValue: dataSource },
        { provide: AuthService, useValue: auth },
      ],
    }).compile();
    service = moduleRef.get(FamiliesService);
  });

  it('refuses to create a second active family', async () => {
    memberships.findOne.mockResolvedValue({ id: 'm1' });
    await expect(service.create('user-1', createDto)).rejects.toBeInstanceOf(ConflictException);
  });

  it('creates the family, the owner membership and the salary category', async () => {
    memberships.findOne.mockResolvedValue(null);
    users.findOne.mockResolvedValue({ displayName: 'Ada Lovelace' });

    const result = await service.create('user-1', createDto);

    expect(result.accessToken).toBe('new-token');
    expect(manager.save).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Ada Lovelace',
        country: 'FR',
        address: '1 rue de la Paix',
        currency: 'EUR',
      }),
    );
    expect(result.family.code).toMatch(/^\d{5}$/);
    expect(result.family.role).toBe('owner');
    expect(manager.save).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'user-1', role: 'owner', leftAt: null }),
    );
    expect(manager.save).toHaveBeenCalledWith(
      expect.objectContaining({
        name: SALARY_CATEGORY_NAME,
        direction: 'in',
        group: 'income',
        createdByUserId: 'user-1',
      }),
    );
  });

  it('refuses to join when the user already has a family', async () => {
    memberships.findOne.mockResolvedValue({ id: 'm1' });
    await expect(service.join('user-1', '12345')).rejects.toBeInstanceOf(ConflictException);
  });

  it('returns 404 when the family code does not exist', async () => {
    memberships.findOne.mockResolvedValue(null);
    families.findOne.mockResolvedValue(null);
    await expect(service.join('user-1', '12345')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('joins a family and resigns the token', async () => {
    memberships.findOne.mockResolvedValue(null);
    families.findOne.mockResolvedValue({
      id: 'family-2',
      name: 'Foyer Ada',
      country: 'France',
      address: '1 rue de la Paix',
      currency: 'EUR',
      code: '12345',
    });
    auth.refresh.mockResolvedValue({
      accessToken: 'joined-token',
      user: { id: 'user-1', familyId: 'family-2', role: 'member' },
    });

    const result = await service.join('user-1', '12345');

    expect(result.accessToken).toBe('joined-token');
    expect(result.family.role).toBe('member');
    expect(memberships.save).toHaveBeenCalled();
  });

  it('hides the current family from a user without a membership', async () => {
    memberships.findOne.mockResolvedValue(null);
    await expect(service.current('user-1')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses a profile change from a member', async () => {
    memberships.findOne.mockResolvedValue({ familyId: 'family-1', role: 'member' });
    await expect(service.update('user-1', { name: 'Autre nom' })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('freezes the currency after a posted movement', async () => {
    memberships.findOne.mockResolvedValue({ familyId: 'family-1', role: 'owner' });
    families.findOne.mockResolvedValue({
      id: 'family-1',
      name: 'Foyer Ada',
      country: 'France',
      address: '1 rue de la Paix',
      currency: 'EUR',
      code: '12345',
    });
    dataSource.query.mockResolvedValueOnce([{ rel: 'expenses' }]).mockResolvedValueOnce([{ found: 1 }]);

    await expect(service.update('user-1', { currency: 'USD' })).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses to let the sole owner leave', async () => {
    memberships.findOne.mockResolvedValue({ id: 'm1', familyId: 'family-1', role: 'owner', leftAt: null });
    memberships.count.mockResolvedValue(1);

    await expect(service.leave('user-1')).rejects.toBeInstanceOf(ConflictException);
    expect(memberships.save).not.toHaveBeenCalled();
  });

  it('closes the membership and resigns a token when a member leaves', async () => {
    const membership = { id: 'm1', familyId: 'family-1', role: 'member', leftAt: null };
    memberships.findOne.mockResolvedValue(membership);
    auth.refresh.mockResolvedValue({
      accessToken: 'left-token',
      user: { id: 'user-1', familyId: null, role: null },
    });

    const result = await service.leave('user-1');

    expect(membership.leftAt).toBeInstanceOf(Date);
    expect(result.accessToken).toBe('left-token');
    expect(result.user.familyId).toBeNull();
  });
});
