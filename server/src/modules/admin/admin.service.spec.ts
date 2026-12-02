import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Family } from '../../entities/family.entity.js';
import { Membership } from '../../entities/membership.entity.js';
import { User } from '../../entities/user.entity.js';
import { AdminService } from './admin.service.js';

describe('AdminService', () => {
  let service: AdminService;
  const users = { find: vi.fn(), findOne: vi.fn(), count: vi.fn(), save: vi.fn(async (value: User) => value) };
  const families = { find: vi.fn() };
  const memberships = { find: vi.fn(), findOne: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AdminService,
        { provide: getRepositoryToken(User), useValue: users },
        { provide: getRepositoryToken(Family), useValue: families },
        { provide: getRepositoryToken(Membership), useValue: memberships },
      ],
    }).compile();
    service = moduleRef.get(AdminService);
  });

  it('refuses a household user', async () => {
    users.findOne.mockResolvedValue({ id: 'user-1', platformRole: 'user' });
    await expect(service.listFamilies('user-1')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('lists every household with its owner', async () => {
    users.findOne.mockResolvedValue({ id: 'admin-1', platformRole: 'super-admin' });
    families.find.mockResolvedValue([
      {
        id: 'family-1',
        name: 'Foyer Ada',
        country: 'FR',
        address: '',
        currency: 'EUR',
        code: '12345',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ]);
    memberships.find.mockResolvedValue([
      { userId: 'owner-1', familyId: 'family-1', role: 'owner', leftAt: null },
      { userId: 'member-1', familyId: 'family-1', role: 'member', leftAt: null },
    ]);
    users.find.mockResolvedValue([
      { id: 'owner-1', firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com' },
      { id: 'member-1', firstName: 'Grace', lastName: 'Hopper', email: 'grace@example.com' },
    ]);

    const result = await service.listFamilies('admin-1');

    expect(result).toEqual([
      expect.objectContaining({
        id: 'family-1',
        memberCount: 2,
        owner: { userId: 'owner-1', firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com' },
      }),
    ]);
  });

  it('refuses to remove the last super admin', async () => {
    users.findOne
      .mockResolvedValueOnce({ id: 'admin-1', platformRole: 'super-admin' })
      .mockResolvedValueOnce({ id: 'admin-1', platformRole: 'super-admin' });
    users.count.mockResolvedValue(1);

    await expect(service.updateRole('admin-1', 'admin-1', 'user')).rejects.toBeInstanceOf(ConflictException);
  });
});
