import type { PlatformRole } from '../../entities/user.entity.js';

export type AuthUser = {
  id: string;
  email: string;
};

export type MembershipRole = 'owner' | 'member';

export type PublicUser = {
  id: string;
  firstName: string;
  lastName: string;
  displayName: string;
  email: string;
  familyId: string | null;
  role: MembershipRole | null;
  platformRole: PlatformRole;
};

export const INVALID_CREDENTIALS = 'Invalid credentials';
