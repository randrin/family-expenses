import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import bcrypt from 'bcrypt';
import { Membership } from '../../entities/membership.entity.js';
import { User } from '../../entities/user.entity.js';
import { INVALID_CREDENTIALS } from './auth-user.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  let service: AuthService;
  const users = {
    findOne: vi.fn(),
    create: vi.fn((value: Partial<User>) => value),
    save: vi.fn(),
    createQueryBuilder: vi.fn(),
  };
  const memberships = { findOne: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(User), useValue: users },
        { provide: getRepositoryToken(Membership), useValue: memberships },
        { provide: JwtService, useValue: { signAsync: vi.fn().mockResolvedValue('token') } },
        {
          provide: ConfigService,
          useValue: { getOrThrow: vi.fn().mockReturnValue(3600), get: vi.fn().mockReturnValue([]) },
        },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  it('uses the same message when the email is unknown or the password is wrong', async () => {
    const query = {
      addSelect: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      getOne: vi.fn().mockResolvedValue(null),
    };
    users.createQueryBuilder.mockReturnValue(query);

    await expect(service.login({ email: 'a@b.c', password: 'secret' })).rejects.toThrow(
      new UnauthorizedException(INVALID_CREDENTIALS),
    );

    query.getOne.mockResolvedValue({
      id: 'user-1',
      email: 'a@b.c',
      password: await bcrypt.hash('other-password', 4),
    });

    await expect(service.login({ email: 'a@b.c', password: 'secret' })).rejects.toThrow(
      new UnauthorizedException(INVALID_CREDENTIALS),
    );
  });

  it('refuses a duplicate email or display name', async () => {
    users.findOne.mockResolvedValue({ id: 'existing' });

    await expect(
      service.register({
        firstName: 'Ada',
        lastName: 'Lovelace',
        displayName: 'ada',
        email: 'ada@example.com',
        password: 'password1',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('does not return the password hash', async () => {
    users.findOne.mockResolvedValue(null);
    users.save.mockImplementation(async (user: User) => ({ ...user, id: 'user-1' }));

    const result = await service.register({
      firstName: 'Ada',
      lastName: 'Lovelace',
      displayName: 'ada',
      email: 'ada@example.com',
      password: 'password1',
    });

    expect(result.accessToken).toBe('token');
    expect(result.user).not.toHaveProperty('password');
    expect(result.user.familyId).toBeNull();
  });

  it('resigns a token with the active membership', async () => {
    users.findOne.mockResolvedValue({
      id: 'user-1',
      email: 'ada@example.com',
      firstName: 'Ada',
      lastName: 'Lovelace',
      displayName: 'ada',
    });
    memberships.findOne.mockResolvedValue({ familyId: 'fam-1', role: 'owner' });

    const result = await service.refresh('user-1');

    expect(result.accessToken).toBe('token');
    expect(result.user.familyId).toBe('fam-1');
    expect(result.user.role).toBe('owner');
    expect(result.user).not.toHaveProperty('password');
  });
});
