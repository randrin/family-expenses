import { api } from "@/api/client";
import type { FamilyRole, RefreshedSession } from "@/api/families";

export type MemberView = {
  userId: string;
  firstName: string;
  lastName: string;
  displayName: string;
  email: string | null;
  role: FamilyRole | "child";
  relation: string | null;
};

export type MembersResponse = {
  members: MemberView[];
  general: { kind: "general"; displayName: "General" };
};

export async function fetchMembers() {
  const { data } = await api.get<MembersResponse>("/families/current/members");
  return data;
}

export async function createChild(input: { firstName: string; lastName: string }) {
  const { data } = await api.post<MemberView>("/families/current/members/children", input);
  return data;
}

export async function removeMember(userId: string) {
  const { data } = await api.delete<RefreshedSession | { removed: true }>(
    `/families/current/members/${userId}`,
  );
  return data;
}
