import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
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
import { EmailProvider } from '../mail/email.provider.js';
import { invitationEmail } from '../mail/invitation-email.js';
import { CreateInvitationDto } from './dto/create-invitation.dto.js';
import { RegisterFromInvitationDto } from './dto/register-from-invitation.dto.js';

const PENDING_EMAIL_CONSTRAINT = 'UQ_invitations_pending_email';
const ACTIVE_MEMBERSHIP_CONSTRAINT = 'UQ_memberships_active_user';
const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type InvitationView = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  relation: string | null;
  status: InvitationStatus;
  acceptUrl: string;
  sentAt: string | null;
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
    private readonly email: EmailProvider,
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
      relation: dto.relation,
      token: randomBytes(32).toString('base64url'),
      status: 'pending',
      expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
      acceptedByUserId: null,
      acceptedAt: null,
      sentAt: null,
    });

    try {
      const saved = await this.invitations.save(invitation);
      await this.deliver(saved);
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

  async renew(userId: string, invitationId: string): Promise<InvitationView> {
    const actor = await this.requireOwner(userId);
    const invitation = await this.invitations.findOne({
      where: { id: invitationId, familyId: actor.familyId },
    });
    if (!invitation) throw new NotFoundException();
    if (this.visibleStatus(invitation) !== 'expired') {
      throw new ConflictException('Invitation is still valid');
    }

    await this.assertNotAlreadyMember(actor.familyId, invitation.email);
    const pending = await this.invitations.findOne({
      where: { familyId: actor.familyId, email: invitation.email, status: 'pending' },
    });
    if (pending && pending.id !== invitation.id) {
      throw new ConflictException('Invitation already sent');
    }

    invitation.token = randomBytes(32).toString('base64url');
    invitation.status = 'pending';
    invitation.expiresAt = new Date(Date.now() + INVITATION_TTL_MS);
    invitation.acceptedByUserId = null;
    invitation.acceptedAt = null;
    const saved = await this.invitations.save(invitation);
    await this.deliver(saved);
    return this.toView(saved);
  }

  async send(userId: string, invitationId: string): Promise<InvitationView> {
    const actor = await this.requireOwner(userId);
    const invitation = await this.invitations.findOne({
      where: { id: invitationId, familyId: actor.familyId },
    });
    if (!invitation) throw new NotFoundException();
    if (this.visibleStatus(invitation) !== 'pending') {
      throw new ConflictException('Invitation is no longer available');
    }
    await this.deliver(invitation, `invitation-${invitation.id}-resend-${Date.now()}`);
    return this.toView(invitation);
  }

  async remove(userId: string, invitationId: string): Promise<void> {
    const actor = await this.requireOwner(userId);
    const invitation = await this.invitations.findOne({
      where: { id: invitationId, familyId: actor.familyId },
    });
    if (!invitation) throw new NotFoundException();
    if (invitation.status === 'accepted') throw new ConflictException('Invitation is no longer available');
    if (invitation.status === 'revoked') return;
    invitation.status = 'revoked';
    await this.invitations.save(invitation);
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

  async registerFromInvitation(token: string, dto: RegisterFromInvitationDto) {
    const invitation = await this.findByToken(token);
    this.assertOpen(invitation);

    const existing = await this.users.findOne({ where: { email: invitation.email } });
    if (existing) {
      await this.refuseIfAlreadyInFamily(existing.id);
      throw new ConflictException('Account already exists');
    }

    const firstName = dto.firstName.trim();
    const lastName = dto.lastName.trim();
    const requestedName = `${firstName} ${lastName}`.replace(/\s+/g, ' ').trim();
    const nameTaken = await this.users.findOne({ where: { displayName: requestedName } });
    const created = await this.auth.register({
      firstName,
      lastName,
      displayName: nameTaken ? invitation.email : requestedName,
      email: invitation.email,
      password: dto.password,
    });

    invitation.firstName = firstName;
    invitation.lastName = lastName;
    await this.invitations.save(invitation);
    return this.accept(created.user.id, token);
  }

  async accept(userId: string, token: string) {
    const invitation = await this.findByToken(token);
    this.assertOpen(invitation);

    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException();
    if (user.email !== invitation.email) {
      throw new ForbiddenException('Invitation email does not match');
    }

    await this.refuseIfAlreadyInFamily(userId);

    try {
      await this.dataSource.transaction(async (manager) => {
        await manager.getRepository(Membership).save(
          manager.getRepository(Membership).create({
            userId,
            familyId: invitation.familyId,
            role: 'member',
            relation: invitation.relation,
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
        await this.refuseIfAlreadyInFamily(userId);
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

  private async refuseIfAlreadyInFamily(userId: string) {
    const active = await this.memberships.findOne({ where: { userId, leftAt: IsNull() } });
    if (!active) return;
    const family = await this.families.findOne({ where: { id: active.familyId } });
    throw new ConflictException({ message: 'Already in a family', familyName: family?.name });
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
      where: { userId: person.id, leftAt: IsNull() },
    });
    if (!membership) return;
    if (membership.familyId === familyId) throw new ConflictException('Already a member');
    throw new ConflictException('Already belongs to a household');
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

  private assertOpen(invitation: Invitation) {
    if (invitation.status === 'revoked') throw new ConflictException('Invitation was withdrawn');
    if (this.visibleStatus(invitation) === 'expired') throw new BadRequestException('Invitation has expired');
    if (invitation.status !== 'pending') throw new ConflictException('Invitation is no longer available');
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
      relation: invitation.relation,
      status: this.visibleStatus(invitation),
      acceptUrl: this.acceptUrl(invitation.token),
      sentAt: invitation.sentAt ? invitation.sentAt.toISOString() : null,
      createdAt: invitation.createdAt.toISOString(),
    };
  }

  private async deliver(invitation: Invitation, idempotencyKey = `invitation-${invitation.id}-${invitation.token}`) {
    const family = await this.families.findOne({ where: { id: invitation.familyId } });
    if (!family) throw new NotFoundException();
    const link = this.acceptUrl(invitation.token);
    try {
      await this.email.send(
        invitation.email,
        `${family.name} vous invite`,
        invitationEmail({ firstName: invitation.firstName, familyName: family.name, link }),
        idempotencyKey,
      );
      invitation.sentAt = new Date();
      await this.invitations.save(invitation);
    } catch (error) {
      if (error instanceof Error && error.message === 'Resend is not configured') {
        throw new ServiceUnavailableException('Email is not configured');
      }
      throw new ServiceUnavailableException('Invitation email could not be sent');
    }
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
