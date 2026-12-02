import { api } from "@/api/client";
import type { FamilyView, RefreshedSession } from "@/api/families";

export type InvitationStatus = "pending" | "accepted" | "expired";

export type InvitationView = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  status: InvitationStatus;
  acceptUrl: string;
  createdAt: string;
};

export type InvitationPreview = {
  familyName: string;
  firstName: string;
  lastName: string;
  email: string;
  status: InvitationStatus;
};

export type InvitationInput = {
  lastName: string;
  firstName: string;
  email: string;
  phone: string | null;
};

export async function fetchInvitations() {
  const { data } = await api.get<{ invitations: InvitationView[] }>("/families/current/invitations");
  return data.invitations;
}

export async function createInvitation(input: InvitationInput) {
  const { data } = await api.post<InvitationView>("/families/current/invitations", input);
  return data;
}

export async function fetchInvitation(token: string) {
  const { data } = await api.get<InvitationPreview>(`/invitations/${token}`);
  return data;
}

export async function acceptInvitation(token: string) {
  const { data } = await api.post<RefreshedSession & { family: FamilyView }>(`/invitations/${token}/accept`);
  return data;
}
