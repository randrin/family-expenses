import { IsIn } from 'class-validator';
import type { PlatformRole } from '../../../entities/user.entity.js';

export class UpdatePlatformRoleDto {
  @IsIn(['user', 'super-admin'])
  platformRole: PlatformRole;
}
