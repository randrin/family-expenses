import { api } from "@/api/client";
import type { FamilyRole } from "@/api/families";

export type PlatformRole = "user" | "super-admin";

export type AdminFamily = {
  id: string;
  name: string;
  country: string;
  address: string;
  currency: string;
  code: string;
  createdAt: string;
  memberCount: number;
  owner: { userId: string; firstName: string; lastName: string; email: string } | null;
};

export type AdminUser = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  platformRole: PlatformRole;
  familyId: string | null;
  familyName: string | null;
  familyRole: FamilyRole | "child" | null;
};

export async function fetchAdminFamilies() {
  const { data } = await api.get<AdminFamily[]>("/admin/families");
  return data;
}

export async function fetchAdminUsers() {
  const { data } = await api.get<AdminUser[]>("/admin/users");
  return data;
}

export async function updatePlatformRole(userId: string, platformRole: PlatformRole) {
  const { data } = await api.patch<AdminUser>(`/admin/users/${userId}/role`, { platformRole });
  return data;
}
