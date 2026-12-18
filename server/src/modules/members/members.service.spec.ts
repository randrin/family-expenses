import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Membership } from '../../entities/membership.entity.js';
import { User } from '../../entities/user.entity.js';
import { AuthService } from '../auth/auth.service.js';
import { GENERAL_ASSIGNEE, MembersService } from './members.service.js';

describe('MembersService', () => {
  let service: MembersService;
  const memberships = {
    find: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn((value: Partial<Membership>) => value),
    save: vi.fn(async (value: Membership) => value),
    count: vi.fn(),
  };
  const users = {
    find: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn((value: Partial<User>) => value),
    save: vi.fn(async (value: Partial<User>) => ({ id: 'child-1', ...value })),
  };
  const auth = { refresh: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        MembersService,
        { provide: getRepositoryToken(Membership), useValue: memberships },
        { provide: getRepositoryToken(User), useValue: users },
        { provide: AuthService, useValue: auth },
      ],
    }).compile();
    service = moduleRef.get(MembersService);
  });

  it('lists active members and the shared pot without creating a user', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    memberships.find.mockResolvedValue([
      { userId: 'member-1', familyId: 'family-1', role: 'member' },
      { userId: 'owner-1', familyId: 'family-1', role: 'owner' },
    ]);
    users.find.mockResolvedValue([
      { id: 'member-1', firstName: 'Grace', lastName: 'Hopper', displayName: 'grace', email: 'grace@example.com' },
      { id: 'owner-1', firstName: 'Ada', lastName: 'Lovelace', displayName: 'ada', email: 'ada@example.com' },
    ]);

    const result = await service.list('owner-1');

    expect(result.members.map((member) => member.displayName)).toEqual(['ada', 'grace']);
    expect(result.members[0]?.role).toBe('owner');
    expect(result.members.every((member) => !('password' in member))).toBe(true);
    expect(result.general).toEqual(GENERAL_ASSIGNEE);
    expect(users.save).not.toHaveBeenCalled();
  });

  it('hides the list without an active membership', async () => {
    memberships.findOne.mockResolvedValue(null);
    await expect(service.list('user-1')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses a removal from a member', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'member-1', familyId: 'family-1', role: 'member' });
    await expect(service.remove('member-1', 'owner-1')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns 404 when the person is not in the family', async () => {
    memberships.findOne
      .mockResolvedValueOnce({ userId: 'owner-1', familyId: 'family-1', role: 'owner' })
      .mockResolvedValueOnce(null);
    await expect(service.remove('owner-1', 'other-1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('sets leftAt and keeps the person record', async () => {
    const target = { userId: 'member-1', familyId: 'family-1', role: 'member', leftAt: null };
    memberships.findOne
      .mockResolvedValueOnce({ userId: 'owner-1', familyId: 'family-1', role: 'owner' })
      .mockResolvedValueOnce(target);

    const result = await service.remove('owner-1', 'member-1');

    expect(target.leftAt).toBeInstanceOf(Date);
    expect(result).toEqual({ removed: true });
    expect(users.save).not.toHaveBeenCalled();
  });

  it('refuses to remove the sole owner', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner', leftAt: null });
    memberships.count.mockResolvedValue(1);

    await expect(service.remove('owner-1', 'owner-1')).rejects.toBeInstanceOf(ConflictException);
    expect(memberships.save).not.toHaveBeenCalled();
  });

  it('adds a child profile without an email or a password', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    users.findOne.mockResolvedValue(null);

    const result = await service.createChild('owner-1', { firstName: 'Emma', lastName: 'Martin' });

    expect(result).toMatchObject({ role: 'child', email: null, displayName: 'Emma Martin' });
    expect(users.save).toHaveBeenCalledWith(expect.objectContaining({ email: null, password: null, firstName: 'Emma' }));
    expect(memberships.save).toHaveBeenCalledWith(expect.objectContaining({ role: 'child', familyId: 'family-1' }));
  });

  it('refuses a child profile from a member', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'member-1', familyId: 'family-1', role: 'member' });
    await expect(service.createChild('member-1', { firstName: 'Emma', lastName: 'Martin' })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
