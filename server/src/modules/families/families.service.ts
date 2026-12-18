import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomInt } from 'node:crypto';
import { DataSource, EntityManager, IsNull, Repository } from 'typeorm';
import {
  Category,
  SALARY_CATEGORY_COLOR,
  SALARY_CATEGORY_NAME,
} from '../../entities/category.entity.js';
import { Family } from '../../entities/family.entity.js';
import { Membership, MembershipRole } from '../../entities/membership.entity.js';
import { User } from '../../entities/user.entity.js';
import { AuthService } from '../auth/auth.service.js';
import { CreateFamilyDto } from './dto/create-family.dto.js';
import { UpdateFamilyDto } from './dto/update-family.dto.js';

export type FamilyView = {
  id: string;
  name: string;
  country: string;
  address: string;
  currency: string;
  code: string;
  role: MembershipRole;
};

const FAMILY_CODE_CONSTRAINT = 'UQ_families_code';
const ACTIVE_MEMBERSHIP_CONSTRAINT = 'UQ_memberships_active_user';

@Injectable()
export class FamiliesService {
  constructor(
    @InjectRepository(Family)
    private readonly families: Repository<Family>,
    @InjectRepository(Membership)
    private readonly memberships: Repository<Membership>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly dataSource: DataSource,
    private readonly auth: AuthService,
  ) {}

  async create(userId: string, dto: CreateFamilyDto) {
    await this.assertNoActiveMembership(userId);
    const family = await this.insertFamily(userId, dto);
    const session = await this.auth.refresh(userId);
    return { ...session, family: this.toView(family, 'owner') };
  }

  async join(userId: string, code: string) {
    await this.assertNoActiveMembership(userId);
    const family = await this.families.findOne({ where: { code } });
    if (!family) {
      throw new NotFoundException();
    }

    try {
      await this.memberships.save(
        this.memberships.create({
          userId,
          familyId: family.id,
          role: 'member',
          leftAt: null,
        }),
      );
    } catch (error) {
      if (isUniqueViolation(error, ACTIVE_MEMBERSHIP_CONSTRAINT)) {
        throw new ConflictException('Already in a family');
      }
      throw error;
    }

    const session = await this.auth.refresh(userId);
    return { ...session, family: this.toView(family, 'member') };
  }

  async current(userId: string): Promise<FamilyView> {
    const membership = await this.requireActive(userId);
    const family = await this.families.findOne({ where: { id: membership.familyId } });
    if (!family) {
      throw new NotFoundException();
    }
    return this.toView(family, membership.role);
  }

  async leave(userId: string) {
    const membership = await this.requireActive(userId);
    await this.assertCanLeave(membership);
    membership.leftAt = new Date();
    await this.memberships.save(membership);
    return this.auth.refresh(userId);
  }

  async update(userId: string, dto: UpdateFamilyDto): Promise<FamilyView> {
    const membership = await this.requireActive(userId);
    if (membership.role !== 'owner') {
      throw new ForbiddenException('Owner role required');
    }

    const family = await this.families.findOne({ where: { id: membership.familyId } });
    if (!family) {
      throw new NotFoundException();
    }

    if (dto.currency && dto.currency !== family.currency.trim()) {
      if (await this.hasPostedMovement(family.id)) {
        throw new ConflictException('Currency is frozen');
      }
      family.currency = dto.currency;
    }
    if (dto.name !== undefined) family.name = dto.name;
    if (dto.country !== undefined) family.country = dto.country;
    if (dto.address !== undefined) family.address = dto.address;

    const saved = await this.families.save(family);
    return this.toView(saved, membership.role);
  }

  private async insertFamily(userId: string, dto: CreateFamilyDto): Promise<Family> {
    const name = await this.householdName(userId);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        return await this.dataSource.transaction(async (manager) => {
          const code = await this.allocateCode(manager);
          const family = await manager.save(
            manager.create(Family, {
              name,
              country: dto.country,
              address: dto.address,
              currency: dto.currency,
              code,
            }),
          );
          await manager.save(
            manager.create(Membership, {
              userId,
              familyId: family.id,
              role: 'owner',
              leftAt: null,
            }),
          );
          await manager.save(
            manager.create(Category, {
              familyId: family.id,
              name: SALARY_CATEGORY_NAME,
              color: SALARY_CATEGORY_COLOR,
              direction: 'in',
              group: 'income',
              createdByUserId: userId,
            }),
          );
          return family;
        });
      } catch (error) {
        if (isUniqueViolation(error, ACTIVE_MEMBERSHIP_CONSTRAINT)) {
          throw new ConflictException('Already in a family');
        }
        if (isUniqueViolation(error, FAMILY_CODE_CONSTRAINT) && attempt < 4) {
          continue;
        }
        throw error;
      }
    }
    throw new ConflictException('Could not allocate a family code');
  }

  private async householdName(userId: string): Promise<string> {
    const user = await this.users.findOne({ where: { id: userId } });
    const displayName = user?.displayName.trim() ?? '';
    if (displayName.length >= 5) return displayName;
    const named = `Foyer ${displayName}`.trim();
    return named.length >= 5 ? named : 'Mon foyer';
  }

  private async allocateCode(manager: EntityManager): Promise<string> {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const code = randomInt(0, 100_000).toString().padStart(5, '0');
      const existing = await manager.findOne(Family, { where: { code } });
      if (!existing) return code;
    }
    throw new ConflictException('Could not allocate a family code');
  }

  private async assertNoActiveMembership(userId: string) {
    const active = await this.memberships.findOne({ where: { userId, leftAt: IsNull() } });
    if (active) {
      throw new ConflictException('Already in a family');
    }
  }

  private async assertCanLeave(membership: Membership) {
    if (membership.role !== 'owner') return;
    const owners = await this.memberships.count({
      where: { familyId: membership.familyId, role: 'owner', leftAt: IsNull() },
    });
    if (owners <= 1) {
      throw new ConflictException('Sole owner cannot leave');
    }
  }

  private async requireActive(userId: string): Promise<Membership> {
    const membership = await this.memberships.findOne({ where: { userId, leftAt: IsNull() } });
    if (!membership) {
      throw new ForbiddenException('No active family');
    }
    return membership;
  }

  private async hasPostedMovement(familyId: string): Promise<boolean> {
    const tables = await this.dataSource.query<{ rel: string | null }[]>(
      `SELECT to_regclass('public.expenses') AS rel`,
    );
    if (!tables[0]?.rel) return false;
    const posted = await this.dataSource.query<{ found: number }[]>(
      `SELECT 1 AS found FROM expenses WHERE "familyId" = $1 AND status = 'posted' LIMIT 1`,
      [familyId],
    );
    return posted.length > 0;
  }

  private toView(family: Family, role: MembershipRole): FamilyView {
    return {
      id: family.id,
      name: family.name,
      country: family.country,
      address: family.address,
      currency: family.currency.trim(),
      code: family.code.trim(),
      role,
    };
  }
}

function isUniqueViolation(error: unknown, constraint: string): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const candidate = error as {
    code?: string;
    constraint?: string;
    driverError?: { code?: string; constraint?: string };
  };
  const code = candidate.code ?? candidate.driverError?.code;
  const name = candidate.constraint ?? candidate.driverError?.constraint;
  return code === '23505' && name === constraint;
}
