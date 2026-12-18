import { api } from "@/api/client";
import type { CreateFamilyInput, UpdateFamilyInput } from "@/schemas/family.schema";

export type FamilyRole = "owner" | "member";

export type FamilyView = {
  id: string;
  name: string;
  country: string;
  address: string;
  currency: string;
  code: string;
  role: FamilyRole;
};

export type AuthSessionBody = {
  accessToken: string;
  user: {
    id: string;
    familyId: string | null;
    role: FamilyRole | null;
  };
  family: FamilyView;
};

export async function createFamily(input: CreateFamilyInput) {
  const { data } = await api.post<AuthSessionBody>("/families", input);
  return data;
}

export async function joinFamily(code: string) {
  const { data } = await api.post<AuthSessionBody>("/families/join", { code });
  return data;
}

export async function fetchCurrentFamily() {
  const { data } = await api.get<FamilyView>("/families/current");
  return data;
}

export async function updateFamily(input: UpdateFamilyInput) {
  const { data } = await api.patch<FamilyView>("/families/current", input);
  return data;
}

export type RefreshedSession = {
  accessToken: string;
  user: {
    id: string;
    familyId: string | null;
    role: FamilyRole | null;
    platformRole: "user" | "super-admin";
  };
};

export async function leaveFamily() {
  const { data } = await api.post<RefreshedSession>("/families/current/leave");
  return data;
}

export async function refreshSession() {
  const { data } = await api.post<RefreshedSession>("/auth/refresh");
  return data;
}
