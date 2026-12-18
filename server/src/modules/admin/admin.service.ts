import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { Family } from '../../entities/family.entity.js';
import { Membership, MembershipRole } from '../../entities/membership.entity.js';
import { PlatformRole, User } from '../../entities/user.entity.js';

export type AdminFamilyView = {
  id: string;
  name: string;
  country: string;
  address: string;
  currency: string;
  code: string;
  createdAt: Date;
  memberCount: number;
  owner: { userId: string; firstName: string; lastName: string; email: string } | null;
};

export type AdminUserView = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  platformRole: PlatformRole;
  familyId: string | null;
  familyName: string | null;
  familyRole: MembershipRole | null;
};

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Family)
    private readonly families: Repository<Family>,
    @InjectRepository(Membership)
    private readonly memberships: Repository<Membership>,
  ) {}

  async listFamilies(actorId: string): Promise<AdminFamilyView[]> {
    await this.requireSuperAdmin(actorId);
    const families = await this.families.find({ order: { createdAt: 'DESC' } });
    const active = await this.memberships.find({ where: { leftAt: IsNull() } });
    const people = await this.people(active.map((row) => row.userId));

    return families.map((family) => {
      const members = active.filter((row) => row.familyId === family.id);
      const owner = members.find((row) => row.role === 'owner');
      const person = owner ? people.get(owner.userId) : undefined;
      return {
        id: family.id,
        name: family.name,
        country: family.country,
        address: family.address,
        currency: family.currency.trim(),
        code: family.code.trim(),
        createdAt: family.createdAt,
        memberCount: members.length,
        owner: person
          ? { userId: person.id, firstName: person.firstName, lastName: person.lastName, email: person.email ?? '' }
          : null,
      };
    });
  }

  async listUsers(actorId: string): Promise<AdminUserView[]> {
    await this.requireSuperAdmin(actorId);
    const users = await this.users.find({ order: { lastName: 'ASC', firstName: 'ASC' } });
    const active = await this.memberships.find({ where: { leftAt: IsNull() } });
    const families = await this.households(active.map((row) => row.familyId));
    const membershipByUser = new Map(active.map((row) => [row.userId, row]));

    return users.map((user) => this.toUserView(user, membershipByUser.get(user.id), families));
  }

  async updateRole(actorId: string, targetId: string, platformRole: PlatformRole): Promise<AdminUserView> {
    await this.requireSuperAdmin(actorId);
    const target = await this.users.findOne({ where: { id: targetId } });
    if (!target) {
      throw new NotFoundException();
    }
    if (platformRole === 'user' && target.platformRole === 'super-admin') {
      const remaining = await this.users.count({ where: { platformRole: 'super-admin' } });
      if (remaining <= 1) {
        throw new ConflictException('Last super admin cannot be removed');
      }
    }
    if (target.platformRole !== platformRole) {
      target.platformRole = platformRole;
      await this.users.save(target);
    }
    const active = await this.memberships.findOne({ where: { userId: target.id, leftAt: IsNull() } });
    const families = await this.households(active ? [active.familyId] : []);
    return this.toUserView(target, active ?? undefined, families);
  }

  private async requireSuperAdmin(userId: string) {
    const user = await this.users.findOne({ where: { id: userId } });
    if (user?.platformRole !== 'super-admin') {
      throw new ForbiddenException('Super admin role required');
    }
  }

  private async people(ids: string[]) {
    if (ids.length === 0) return new Map<string, User>();
    const users = await this.users.find({ where: { id: In([...new Set(ids)]) } });
    return new Map(users.map((user) => [user.id, user]));
  }

  private async households(ids: string[]) {
    if (ids.length === 0) return new Map<string, Family>();
    const families = await this.families.find({ where: { id: In([...new Set(ids)]) } });
    return new Map(families.map((family) => [family.id, family]));
  }

  private toUserView(user: User, membership: Membership | undefined, families: Map<string, Family>): AdminUserView {
    const family = membership ? families.get(membership.familyId) : undefined;
    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email ?? '',
      platformRole: user.platformRole === 'super-admin' ? 'super-admin' : 'user',
      familyId: membership?.familyId ?? null,
      familyName: family?.name ?? null,
      familyRole: membership?.role ?? null,
    };
  }
}
