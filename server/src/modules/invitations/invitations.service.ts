import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { DataSource, IsNull, Repository } from 'typeorm';
import { Family } from '../../entities/family.entity.js';
import { Invitation, InvitationStatus } from '../../entities/invitation.entity.js';
import { Membership } from '../../entities/membership.entity.js';
import { User } from '../../entities/user.entity.js';
import { AuthService } from '../auth/auth.service.js';
import { CreateInvitationDto } from './dto/create-invitation.dto.js';

const PENDING_EMAIL_CONSTRAINT = 'UQ_invitations_pending_email';
const ACTIVE_MEMBERSHIP_CONSTRAINT = 'UQ_memberships_active_user';
const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type InvitationView = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  status: InvitationStatus;
  acceptUrl: string;
  createdAt: string;
};

export type InvitationPreview = {
  familyName: string;
  firstName: string;
  lastName: string;
  email: string;
  status: InvitationStatus;
};

@Injectable()
export class InvitationsService {
  constructor(
    @InjectRepository(Invitation)
    private readonly invitations: Repository<Invitation>,
    @InjectRepository(Membership)
    private readonly memberships: Repository<Membership>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Family)
    private readonly families: Repository<Family>,
    private readonly dataSource: DataSource,
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  async create(userId: string, dto: CreateInvitationDto): Promise<InvitationView> {
    const actor = await this.requireOwner(userId);
    const email = dto.email.trim().toLowerCase();
    await this.assertNotAlreadyMember(actor.familyId, email);
    await this.expirePending(actor.familyId, email);

    const invitation = this.invitations.create({
      familyId: actor.familyId,
      invitedByUserId: userId,
      firstName: dto.firstName.trim(),
      lastName: dto.lastName.trim(),
      email,
      phone: dto.phone ?? null,
      token: randomBytes(32).toString('base64url'),
      status: 'pending',
      expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
      acceptedByUserId: null,
      acceptedAt: null,
    });

    try {
      const saved = await this.invitations.save(invitation);
      return this.toView(saved);
    } catch (error) {
      if (isUniqueViolation(error, PENDING_EMAIL_CONSTRAINT)) {
        throw new ConflictException('Invitation already sent');
      }
      throw error;
    }
  }

  async list(userId: string): Promise<{ invitations: InvitationView[] }> {
    const actor = await this.requireOwner(userId);
    const rows = await this.invitations.find({
      where: { familyId: actor.familyId, status: 'pending' },
      order: { createdAt: 'DESC' },
    });
    return { invitations: rows.map((row) => this.toView(row)) };
  }

  async preview(token: string): Promise<InvitationPreview> {
    const invitation = await this.findByToken(token);
    const family = await this.families.findOne({ where: { id: invitation.familyId } });
    if (!family) throw new NotFoundException();
    return {
      familyName: family.name,
      firstName: invitation.firstName,
      lastName: invitation.lastName,
      email: invitation.email,
      status: this.visibleStatus(invitation),
    };
  }

  async accept(userId: string, token: string) {
    const invitation = await this.findByToken(token);
    if (this.visibleStatus(invitation) === 'expired') {
      throw new BadRequestException('Invitation has expired');
    }
    if (invitation.status !== 'pending') {
      throw new ConflictException('Invitation is no longer available');
    }

    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException();
    if (user.email !== invitation.email) {
      throw new ForbiddenException('Invitation email does not match');
    }

    const active = await this.memberships.findOne({ where: { userId, leftAt: IsNull() } });
    if (active) throw new ConflictException('Already in a family');

    try {
      await this.dataSource.transaction(async (manager) => {
        await manager.getRepository(Membership).save(
          manager.getRepository(Membership).create({
            userId,
            familyId: invitation.familyId,
            role: 'member',
            leftAt: null,
          }),
        );
        invitation.status = 'accepted';
        invitation.acceptedByUserId = userId;
        invitation.acceptedAt = new Date();
        await manager.getRepository(Invitation).save(invitation);
      });
    } catch (error) {
      if (isUniqueViolation(error, ACTIVE_MEMBERSHIP_CONSTRAINT)) {
        throw new ConflictException('Already in a family');
      }
      throw error;
    }

    const family = await this.families.findOne({ where: { id: invitation.familyId } });
    if (!family) throw new NotFoundException();
    const session = await this.auth.refresh(userId);
    return {
      ...session,
      family: {
        id: family.id,
        name: family.name,
        country: family.country,
        address: family.address,
        currency: family.currency.trim(),
        code: family.code.trim(),
        role: 'member' as const,
      },
    };
  }

  private async requireOwner(userId: string): Promise<Membership> {
    const membership = await this.memberships.findOne({ where: { userId, leftAt: IsNull() } });
    if (!membership) throw new ForbiddenException('No active family');
    if (membership.role !== 'owner') throw new ForbiddenException('Owner role required');
    return membership;
  }

  private async assertNotAlreadyMember(familyId: string, email: string) {
    const person = await this.users.findOne({ where: { email } });
    if (!person) return;
    const membership = await this.memberships.findOne({
      where: { userId: person.id, familyId, leftAt: IsNull() },
    });
    if (membership) throw new ConflictException('Already a member');
  }

  private async expirePending(familyId: string, email: string) {
    const existing = await this.invitations.findOne({
      where: { familyId, email, status: 'pending' },
    });
    if (!existing) return;
    if (existing.expiresAt.getTime() > Date.now()) {
      throw new ConflictException('Invitation already sent');
    }
    existing.status = 'expired';
    await this.invitations.save(existing);
  }

  private async findByToken(token: string): Promise<Invitation> {
    if (!/^[A-Za-z0-9_-]{20,128}$/.test(token)) throw new NotFoundException();
    const invitation = await this.invitations.findOne({ where: { token } });
    if (!invitation) throw new NotFoundException();
    return invitation;
  }

  private visibleStatus(invitation: Invitation): InvitationStatus {
    if (invitation.status === 'pending' && invitation.expiresAt.getTime() <= Date.now()) {
      return 'expired';
    }
    return invitation.status;
  }

  private toView(invitation: Invitation): InvitationView {
    return {
      id: invitation.id,
      firstName: invitation.firstName,
      lastName: invitation.lastName,
      email: invitation.email,
      phone: invitation.phone,
      status: this.visibleStatus(invitation),
      acceptUrl: this.acceptUrl(invitation.token),
      createdAt: invitation.createdAt.toISOString(),
    };
  }

  private acceptUrl(token: string) {
    const origin = this.config.getOrThrow<string>('clientOrigin').replace(/\/$/, '');
    return `${origin}/invite/${token}`;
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
