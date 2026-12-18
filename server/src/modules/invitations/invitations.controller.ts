import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import type { AuthUser } from '../auth/auth-user.js';
import { CreateInvitationDto } from './dto/create-invitation.dto.js';
import { RegisterFromInvitationDto } from './dto/register-from-invitation.dto.js';
import { InvitationsService } from './invitations.service.js';

@Controller()
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  @Post('families/current/invitations')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateInvitationDto) {
    return this.invitations.create(user.id, dto);
  }

  @Get('families/current/invitations')
  list(@CurrentUser() user: AuthUser) {
    return this.invitations.list(user.id);
  }

  @Post('families/current/invitations/:id/renew')
  renew(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.invitations.renew(user.id, id);
  }

  @Post('families/current/invitations/:id/send')
  send(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.invitations.send(user.id, id);
  }

  @Delete('families/current/invitations/:id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.invitations.remove(user.id, id);
  }

  @Public()
  @Get('invitations/:token')
  preview(@Param('token') token: string) {
    return this.invitations.preview(token);
  }

  @Public()
  @Post('invitations/:token/register')
  register(@Param('token') token: string, @Body() dto: RegisterFromInvitationDto) {
    return this.invitations.registerFromInvitation(token, dto);
  }

  @Post('invitations/:token/accept')
  accept(@CurrentUser() user: AuthUser, @Param('token') token: string) {
    return this.invitations.accept(user.id, token);
  }
}
