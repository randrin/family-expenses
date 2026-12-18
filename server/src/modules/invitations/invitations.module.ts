import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Family } from '../../entities/family.entity.js';
import { Invitation } from '../../entities/invitation.entity.js';
import { Membership } from '../../entities/membership.entity.js';
import { User } from '../../entities/user.entity.js';
import { AuthModule } from '../auth/auth.module.js';
import { EmailProvider } from '../mail/email.provider.js';
import { InvitationsController } from './invitations.controller.js';
import { InvitationsService } from './invitations.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Invitation, Membership, User, Family]), AuthModule],
  controllers: [InvitationsController],
  providers: [InvitationsService, EmailProvider],
})
export class InvitationsModule {}
