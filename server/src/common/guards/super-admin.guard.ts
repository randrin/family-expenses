import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../entities/user.entity.js';
import type { AuthUser } from '../../modules/auth/auth-user.js';

@Injectable()
export class SuperAdminGuard implements CanActivate {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<{ user?: AuthUser }>();
    const userId = request.user?.id;
    if (!userId) {
      throw new ForbiddenException('Super admin role required');
    }
    const user = await this.users.findOne({ where: { id: userId } });
    if (user?.platformRole !== 'super-admin') {
      throw new ForbiddenException('Super admin role required');
    }
    return true;
  }
}
