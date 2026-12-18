import { ConflictException, ForbiddenException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Family } from '../../entities/family.entity.js';
import { Invitation } from '../../entities/invitation.entity.js';
import { Membership } from '../../entities/membership.entity.js';
import { User } from '../../entities/user.entity.js';
import { AuthService } from '../auth/auth.service.js';
import { EmailProvider } from '../mail/email.provider.js';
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
  const auth = { refresh: vi.fn(), register: vi.fn() };
  const config = { getOrThrow: vi.fn(() => 'http://localhost:3001') };
  const email = { send: vi.fn().mockResolvedValue({ provider: 'resend', messageId: 'msg-1' }) };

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
        { provide: EmailProvider, useValue: email },
      ],
    }).compile();
    service = moduleRef.get(InvitationsService);
  });

  it('lets the administrator invite a person and returns the validation link', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    users.findOne.mockResolvedValue(null);
    invitations.findOne.mockResolvedValue(null);
    families.findOne.mockResolvedValue({ id: 'family-1', name: 'Foyer Nimpa' });

    const result = await service.create('owner-1', {
      lastName: 'Nimpa',
      firstName: 'Aline',
      email: 'Aline@Example.com',
      phone: null,
      relation: 'sister',
    });

    expect(result.email).toBe('aline@example.com');
    expect(result.status).toBe('pending');
    expect(result.sentAt).toEqual(expect.any(String));
    expect(result.acceptUrl).toMatch(/^http:\/\/localhost:3001\/invite\/[A-Za-z0-9_-]+$/);
    expect(invitations.save).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'aline@example.com', status: 'pending', phone: null, relation: 'sister' }),
    );
    expect(email.send).toHaveBeenCalledWith(
      'aline@example.com',
      'Foyer Nimpa vous invite',
      expect.stringContaining(result.acceptUrl),
      expect.stringContaining('invitation-'),
    );
  });

  it('keeps the invitation when the email cannot be sent', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    users.findOne.mockResolvedValue(null);
    invitations.findOne.mockResolvedValue(null);
    families.findOne.mockResolvedValue({ id: 'family-1', name: 'Foyer Nimpa' });
    email.send.mockRejectedValueOnce(new Error('provider down'));

    await expect(
      service.create('owner-1', {
        lastName: 'Nimpa',
        firstName: 'Aline',
        email: 'aline@example.com',
        phone: null,
        relation: 'sister',
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(invitations.save).toHaveBeenCalled();
  });

  it('refuses an invitation from a user', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'member-1', familyId: 'family-1', role: 'member' });
    await expect(
      service.create('member-1', { lastName: 'Nimpa', firstName: 'Aline', email: 'aline@example.com', relation: 'sister' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses to invite someone who already belongs to a household', async () => {
    memberships.findOne
      .mockResolvedValueOnce({ userId: 'owner-1', familyId: 'family-1', role: 'owner' })
      .mockResolvedValueOnce({ userId: 'user-2', familyId: 'family-2', leftAt: null });
    users.findOne.mockResolvedValue({ id: 'user-2', email: 'aline@example.com' });

    await expect(
      service.create('owner-1', { lastName: 'Nimpa', firstName: 'Aline', email: 'aline@example.com', relation: 'sister' }),
    ).rejects.toThrow('Already belongs to a household');
    expect(invitations.save).not.toHaveBeenCalled();
    expect(email.send).not.toHaveBeenCalled();
  });

  it('refuses a second pending invitation for the same email', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    users.findOne.mockResolvedValue(null);
    invitations.findOne.mockResolvedValue({
      status: 'pending',
      expiresAt: new Date(Date.now() + 60_000),
    });
    await expect(
      service.create('owner-1', { lastName: 'Nimpa', firstName: 'Aline', email: 'aline@example.com', relation: 'sister' }),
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

  it('renews an expired invitation with a new link', async () => {
    const invitation = {
      id: 'invite-1',
      familyId: 'family-1',
      email: 'aline@example.com',
      firstName: 'Aline',
      token: 'old-token-old-token-old-token',
      status: 'pending' as const,
      expiresAt: new Date(Date.now() - 60_000),
      acceptedByUserId: null,
      acceptedAt: null,
      createdAt: new Date('2026-11-01T00:00:00.000Z'),
    };
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    invitations.findOne.mockResolvedValueOnce(invitation).mockResolvedValueOnce(invitation);
    users.findOne.mockResolvedValue(null);
    families.findOne.mockResolvedValue({ id: 'family-1', name: 'Foyer Nimpa' });

    const result = await service.renew('owner-1', 'invite-1');

    expect(result.status).toBe('pending');
    expect(result.acceptUrl).not.toContain('old-token-old-token-old-token');
    expect(invitations.save).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'invite-1', status: 'pending', email: 'aline@example.com' }),
    );
    expect(invitation.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('refuses to renew an invitation that is still valid', async () => {
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    invitations.findOne.mockResolvedValue({
      id: 'invite-1',
      familyId: 'family-1',
      status: 'pending',
      expiresAt: new Date(Date.now() + 60_000),
    });
    await expect(service.renew('owner-1', 'invite-1')).rejects.toBeInstanceOf(ConflictException);
  });

  it('creates the account from the invitation when the email is new', async () => {
    const invitation = {
      familyId: 'family-1',
      email: 'aline@example.com',
      firstName: 'Test',
      lastName: 'Test',
      token: 'a'.repeat(32),
      status: 'pending' as const,
      expiresAt: new Date(Date.now() + 60_000),
      acceptedByUserId: null,
      acceptedAt: null,
    };
    invitations.findOne.mockResolvedValue(invitation);
    users.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'user-2', email: 'aline@example.com' });
    auth.register.mockResolvedValue({ user: { id: 'user-2' } });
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

    const result = await service.registerFromInvitation(invitation.token, {
      firstName: '  Aline ',
      lastName: 'Nimpa',
      password: 'password1',
    });

    expect(auth.register).toHaveBeenCalledWith({
      firstName: 'Aline',
      lastName: 'Nimpa',
      displayName: 'Aline Nimpa',
      email: 'aline@example.com',
      password: 'password1',
    });
    expect(invitation.status).toBe('accepted');
    expect(result.user.familyId).toBe('family-1');
  });

  it('asks an existing account to sign in instead of creating another one', async () => {
    invitations.findOne.mockResolvedValue({
      familyId: 'family-1',
      email: 'aline@example.com',
      token: 'a'.repeat(32),
      status: 'pending',
      expiresAt: new Date(Date.now() + 60_000),
    });
    users.findOne.mockResolvedValue({ id: 'user-2', email: 'aline@example.com' });
    memberships.findOne.mockResolvedValue(null);

    await expect(
      service.registerFromInvitation('a'.repeat(32), { firstName: 'Aline', lastName: 'Nimpa', password: 'password1' }),
    ).rejects.toThrow('Account already exists');
    expect(auth.register).not.toHaveBeenCalled();
  });

  it('refuses to create an account that already belongs to a household', async () => {
    invitations.findOne.mockResolvedValue({
      familyId: 'family-1',
      email: 'aline@example.com',
      token: 'a'.repeat(32),
      status: 'pending',
      expiresAt: new Date(Date.now() + 60_000),
    });
    users.findOne.mockResolvedValue({ id: 'user-2', email: 'aline@example.com' });
    memberships.findOne.mockResolvedValue({ userId: 'user-2', familyId: 'family-2', leftAt: null });
    families.findOne.mockResolvedValue({ id: 'family-2', name: 'Famille Matho' });

    await expect(
      service.registerFromInvitation('a'.repeat(32), { firstName: 'Aline', lastName: 'Nimpa', password: 'password1' }),
    ).rejects.toMatchObject({ message: 'Already in a family', response: { familyName: 'Famille Matho' } });
    expect(auth.register).not.toHaveBeenCalled();
  });

  it('withdraws a pending invitation so the link can no longer be accepted', async () => {
    const invitation = {
      id: 'invite-1',
      familyId: 'family-1',
      email: 'aline@example.com',
      token: 'a'.repeat(32),
      status: 'pending' as const,
      expiresAt: new Date(Date.now() + 60_000),
    };
    memberships.findOne.mockResolvedValue({ userId: 'owner-1', familyId: 'family-1', role: 'owner' });
    invitations.findOne.mockResolvedValue(invitation);

    await service.remove('owner-1', 'invite-1');

    expect(invitation.status).toBe('revoked');
    await expect(service.accept('user-2', invitation.token)).rejects.toThrow('Invitation was withdrawn');
    await expect(
      service.registerFromInvitation(invitation.token, { firstName: 'Aline', lastName: 'Nimpa', password: 'password1' }),
    ).rejects.toThrow('Invitation was withdrawn');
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
