"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { acceptInvitation, createInvitation, fetchInvitation, fetchInvitations } from "@/api/invitations";
import type { FamilyRole } from "@/api/families";
import { useNotify } from "@/hooks/use-notify";

async function storeSession(
  update: (data: { accessToken: string; familyId: string | null; role: FamilyRole | null }) => Promise<unknown>,
  accessToken: string,
  familyId: string | null,
  role: FamilyRole | null,
) {
  await update({ accessToken, familyId, role });
}

export function useInvitations() {
  const { data: session, status } = useSession();
  return useQuery({
    queryKey: ["invitations"],
    enabled: status === "authenticated" && session?.role === "owner",
    queryFn: fetchInvitations,
  });
}

export function useInvitation(token: string) {
  return useQuery({
    queryKey: ["invitation", token],
    enabled: token.length > 0,
    queryFn: () => fetchInvitation(token),
    retry: false,
  });
}

export function useCreateInvitation() {
  const queryClient = useQueryClient();
  const notify = useNotify();
  return useMutation({
    mutationFn: createInvitation,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["invitations"] });
      notify.success("members.sent");
    },
    onError: (error) => notify.error(error),
  });
}

export function useAcceptInvitation(token: string) {
  const queryClient = useQueryClient();
  const { update } = useSession();
  const router = useRouter();
  const notify = useNotify();

  return useMutation({
    mutationFn: () => acceptInvitation(token),
    onSuccess: async (data) => {
      await storeSession(update, data.accessToken, data.user.familyId, data.user.role);
      await queryClient.clear();
      router.push("/family");
    },
    onError: (error) => notify.error(error),
  });
}
