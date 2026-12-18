import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcrypt';
import { IsNull, Repository } from 'typeorm';
import { Membership } from '../../entities/membership.entity.js';
import { User, type PlatformRole } from '../../entities/user.entity.js';
import { INVALID_CREDENTIALS, PublicUser } from './auth-user.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(Membership)
    private readonly memberships: Repository<Membership>,
  ) {}

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    const displayName = dto.displayName.trim();
    const existing = await this.users.findOne({
      where: [{ email }, { displayName }],
    });
    if (existing) {
      throw new ConflictException('Email or display name already used');
    }

    const password = await bcrypt.hash(dto.password, 10);
    const user = await this.users.save(
      this.users.create({
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        displayName,
        email,
        password,
        platformRole: this.platformRoleFor(email),
      }),
    );

    return { accessToken: await this.sign(user), user: await this.toPublic(user) };
  }

  async login(dto: LoginDto) {
    const user = await this.users
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.email = :email', { email: dto.email.trim().toLowerCase() })
      .getOne();

    const passwordMatches = user?.password ? await bcrypt.compare(dto.password, user.password) : false;
    if (!user || !passwordMatches) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    const membership = await this.memberships.findOne({ where: { userId: user.id, leftAt: IsNull() } });
    if (membership?.role === 'child') {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    return { accessToken: await this.sign(user), user: await this.toPublic(await this.ensureSuperAdmin(user)) };
  }

  async me(userId: string): Promise<PublicUser> {
    return this.toPublic(await this.requireUser(userId));
  }

  async refresh(userId: string) {
    const user = await this.requireUser(userId);
    return { accessToken: await this.sign(user), user: await this.toPublic(user) };
  }

  private async requireUser(userId: string): Promise<User> {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    return user;
  }

  private sign(user: Pick<User, 'id' | 'email'>) {
    return this.jwt.signAsync(
      { sub: user.id, email: user.email },
      { expiresIn: this.config.getOrThrow<number>('jwtExpiresInSeconds') },
    );
  }

  private async toPublic(user: User): Promise<PublicUser> {
    const current = await this.ensureSuperAdmin(user);
    const membership = await this.memberships.findOne({
      where: { userId: current.id, leftAt: IsNull() },
    });
    return {
      id: current.id,
      firstName: current.firstName,
      lastName: current.lastName,
      displayName: current.displayName,
      email: current.email ?? '',
      familyId: membership?.familyId ?? null,
      role: membership?.role === 'owner' || membership?.role === 'member' ? membership.role : null,
      platformRole: current.platformRole === 'super-admin' ? 'super-admin' : 'user',
    };
  }

  private platformRoleFor(email: string): PlatformRole {
    return this.isSuperAdminEmail(email) ? 'super-admin' : 'user';
  }

  private async ensureSuperAdmin(user: User): Promise<User> {
    if (!this.isSuperAdminEmail(user.email) || user.platformRole === 'super-admin') return user;
    user.platformRole = 'super-admin';
    return this.users.save(user);
  }

  private isSuperAdminEmail(email: string | null) {
    if (!email) return false;
    const emails = this.config.get<string[]>('superAdminEmails') ?? [];
    return emails.includes(email.trim().toLowerCase());
  }
}
