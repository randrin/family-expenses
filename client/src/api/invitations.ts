import { api } from "@/api/client";
import type { FamilyView, RefreshedSession } from "@/api/families";

export type InvitationStatus = "pending" | "accepted" | "expired" | "revoked";

export type InvitationView = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  relation: string | null;
  status: InvitationStatus;
  acceptUrl: string;
  sentAt: string | null;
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
  relation: string;
};

export async function fetchInvitations() {
  const { data } = await api.get<{ invitations: InvitationView[] }>("/families/current/invitations");
  return data.invitations;
}

export async function createInvitation(input: InvitationInput) {
  const { data } = await api.post<InvitationView>("/families/current/invitations", input);
  return data;
}

export async function renewInvitation(id: string) {
  const { data } = await api.post<InvitationView>(`/families/current/invitations/${id}/renew`);
  return data;
}

export async function sendInvitation(id: string) {
  const { data } = await api.post<InvitationView>(`/families/current/invitations/${id}/send`);
  return data;
}

export async function deleteInvitation(id: string) {
  await api.delete(`/families/current/invitations/${id}`);
}

export async function fetchInvitation(token: string) {
  const { data } = await api.get<InvitationPreview>(`/invitations/${token}`);
  return data;
}

export async function registerFromInvitation(token: string, input: { firstName: string; lastName: string; password: string }) {
  const { data } = await api.post<RefreshedSession & { family: FamilyView }>(`/invitations/${token}/register`, input);
  return data;
}

export async function acceptInvitation(token: string) {
  const { data } = await api.post<RefreshedSession & { family: FamilyView }>(`/invitations/${token}/accept`);
  return data;
}
