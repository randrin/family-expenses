import { ConflictException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Family } from '../../entities/family.entity.js';
import { Invitation } from '../../entities/invitation.entity.js';
import { Membership } from '../../entities/membership.entity.js';
import { User } from '../../entities/user.entity.js';
import { AuthService } from '../auth/auth.service.js';
import { InvitationsService } from './invitations.service.js';

describe('InvitationsService', () => {
  let service: InvitationsService;
  const invitations = {
    create: vi.fn((value: Partial<Invitation>) => value),
    save: vi.fn(async (value: Invitation) => ({ ...value, createdAt: new Date('2026-11-16T00:00:00.000Z') })),
    find: vi.fn(),
    findOne: vi.fn(),
  };
  const memberships = { findOne: vi.fn(), create: vi.fn((value: Partial<Membership>) => value), save: vi.fn() };
  const users = { findOne: vi.fn() };
  const families = { findOne: vi.fn() };
  const dataSource = {
    transaction: vi.fn(async (work: (manager: unknown) => Promise<void>) =>
      work({
        getRepository: (entity: unknown) => (entity === Membership ? memberships : invitations),
      }),
    ),
  };
  const auth = { refresh: vi.fn() };
  const config = { getOrThrow: vi.fn(() => 'http://localhost:3001') };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        InvitationsService,
        { provide: getRepositoryToken(Invitation), useValue: invitations },
        { provide: getRepositoryToken(Membership), useValue: memberships },
        { provide: getRepositoryToken(User), useValue: users },
        { provide: getRepositoryToken(Family), useValue: families },
        { provide: DataSource, useValue: dataSource },
        { provide: AuthService, useValue: auth },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();
    service = moduleRef.get(InvitationsService);
  });

  it('lets the administrator invite a person and returns the validation link', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    users.findOne.mockResolvedValue(null);
    invitations.findOne.mockResolvedValue(null);

    const result = await service.create('owner-1', {
      lastName: 'Nimpa',
      firstName: 'Aline',
      email: 'Aline@Example.com',
      phone: null,
    });

    expect(result.email).toBe('aline@example.com');
    expect(result.status).toBe('pending');
    expect(result.acceptUrl).toMatch(/^http:\/\/localhost:3001\/invite\/[A-Za-z0-9_-]+$/);
    expect(invitations.save).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'aline@example.com', status: 'pending', phone: null }),
    );
  });

  it('refuses an invitation from a user', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'member-1', familyId: 'family-1', role: 'member' });
    await expect(
      service.create('member-1', { lastName: 'Nimpa', firstName: 'Aline', email: 'aline@example.com' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses a second pending invitation for the same email', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    users.findOne.mockResolvedValue(null);
    invitations.findOne.mockResolvedValue({
      status: 'pending',
      expiresAt: new Date(Date.now() + 60_000),
    });
    await expect(
      service.create('owner-1', { lastName: 'Nimpa', firstName: 'Aline', email: 'aline@example.com' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('adds the invited person as a user once they accept', async () => {
    const invitation = {
      familyId: 'family-1',
      email: 'aline@example.com',
      token: 'a'.repeat(32),
      status: 'pending' as const,
      expiresAt: new Date(Date.now() + 60_000),
      acceptedByUserId: null,
      acceptedAt: null,
    };
    invitations.findOne.mockResolvedValue(invitation);
    users.findOne.mockResolvedValue({ id: 'user-2', email: 'aline@example.com' });
    memberships.findOne.mockResolvedValue(null);
    families.findOne.mockResolvedValue({
      id: 'family-1',
      name: 'Foyer Nimpa',
      country: 'FR',
      address: '1 rue',
      currency: 'EUR',
      code: '12345',
    });
    auth.refresh.mockResolvedValue({
      accessToken: 'token',
      user: { id: 'user-2', familyId: 'family-1', role: 'member' },
    });

    const result = await service.accept('user-2', invitation.token);

    expect(memberships.save).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'user-2', familyId: 'family-1', role: 'member' }),
    );
    expect(invitation.status).toBe('accepted');
    expect(result.family.role).toBe('member');
  });

  it('refuses acceptance when the signed-in email is different', async () => {
    invitations.findOne.mockResolvedValue({
      familyId: 'family-1',
      email: 'aline@example.com',
      token: 'a'.repeat(32),
      status: 'pending',
      expiresAt: new Date(Date.now() + 60_000),
    });
    users.findOne.mockResolvedValue({ id: 'user-3', email: 'other@example.com' });
    await expect(service.accept('user-3', 'a'.repeat(32))).rejects.toBeInstanceOf(ForbiddenException);
  });
});
