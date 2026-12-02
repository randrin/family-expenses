import { api } from "@/api/client";
import type { FamilyRole, RefreshedSession } from "@/api/families";

export type MemberView = {
  userId: string;
  firstName: string;
  lastName: string;
  displayName: string;
  email: string;
  role: FamilyRole;
};

export type MembersResponse = {
  members: MemberView[];
  general: { kind: "general"; displayName: "General" };
};

export async function fetchMembers() {
  const { data } = await api.get<MembersResponse>("/families/current/members");
  return data;
}

export async function removeMember(userId: string) {
  const { data } = await api.delete<RefreshedSession | { removed: true }>(
    `/families/current/members/${userId}`,
  );
  return data;
}
