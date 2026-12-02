import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { Membership, MembershipRole } from '../../entities/membership.entity.js';
import { User } from '../../entities/user.entity.js';
import { AuthService } from '../auth/auth.service.js';

export const GENERAL_ASSIGNEE = { kind: 'general' as const, displayName: 'General' };

export type MemberView = {
  userId: string;
  firstName: string;
  lastName: string;
  displayName: string;
  email: string;
  role: MembershipRole;
};

@Injectable()
export class MembersService {
  constructor(
    @InjectRepository(Membership)
    private readonly memberships: Repository<Membership>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly auth: AuthService,
  ) {}

  async list(userId: string) {
    const active = await this.requireActive(userId);
    const rows = await this.memberships.find({
      where: { familyId: active.familyId, leftAt: IsNull() },
    });
    const people = await this.users.find({ where: { id: In(rows.map((row) => row.userId)) } });
    const byId = new Map(people.map((person) => [person.id, person]));

    const members = rows
      .flatMap((row) => {
        const person = byId.get(row.userId);
        if (!person) return [];
        return [
          {
            userId: person.id,
            firstName: person.firstName,
            lastName: person.lastName,
            displayName: person.displayName,
            email: person.email,
            role: row.role,
          },
        ];
      })
      .sort((left, right) => {
        if (left.role !== right.role) return left.role === 'owner' ? -1 : 1;
        return left.displayName.localeCompare(right.displayName);
      });

    return { members, general: GENERAL_ASSIGNEE };
  }

  async remove(actorId: string, targetUserId: string) {
    const actor = await this.requireActive(actorId);
    if (actor.role !== 'owner') {
      throw new ForbiddenException('Owner role required');
    }

    const target = await this.memberships.findOne({
      where: { userId: targetUserId, familyId: actor.familyId, leftAt: IsNull() },
    });
    if (!target) {
      throw new NotFoundException();
    }
    if (target.role === 'owner') {
      const owners = await this.memberships.count({
        where: { familyId: actor.familyId, role: 'owner', leftAt: IsNull() },
      });
      if (owners <= 1) {
        throw new ConflictException('Sole owner cannot leave');
      }
    }

    target.leftAt = new Date();
    await this.memberships.save(target);

    if (actorId === targetUserId) {
      return this.auth.refresh(actorId);
    }
    return { removed: true as const };
  }

  private async requireActive(userId: string): Promise<Membership> {
    const membership = await this.memberships.findOne({ where: { userId, leftAt: IsNull() } });
    if (!membership) {
      throw new ForbiddenException('No active family');
    }
    return membership;
  }
}
