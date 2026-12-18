"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { createFamily, fetchCurrentFamily, joinFamily, updateFamily } from "@/api/families";
import { useNotify } from "@/hooks/use-notify";
import type { CreateFamilyInput, UpdateFamilyInput } from "@/schemas/family.schema";

async function storeFamilySession(
  update: (data: { accessToken: string; familyId: string | null; role: "owner" | "member" | null }) => Promise<unknown>,
  accessToken: string,
  familyId: string | null,
  role: "owner" | "member" | null,
) {
  await update({ accessToken, familyId, role });
}

export function useCurrentFamily() {
  const { data: session, status } = useSession();
  return useQuery({
    queryKey: ["family", "current"],
    enabled: status === "authenticated" && Boolean(session?.familyId),
    queryFn: fetchCurrentFamily,
  });
}

export function useCreateFamily() {
  const { update } = useSession();
  const queryClient = useQueryClient();
  const router = useRouter();
  const notify = useNotify();

  return useMutation({
    mutationFn: (input: CreateFamilyInput) => createFamily(input),
    onSuccess: async (data) => {
      await storeFamilySession(update, data.accessToken, data.user.familyId, data.user.role);
      await queryClient.invalidateQueries({ queryKey: ["family"] });
      router.push("/family");
    },
    onError: (error) => notify.error(error),
  });
}

export function useJoinFamily() {
  const { update } = useSession();
  const queryClient = useQueryClient();
  const router = useRouter();
  const notify = useNotify();

  return useMutation({
    mutationFn: (code: string) => joinFamily(code),
    onSuccess: async (data) => {
      await storeFamilySession(update, data.accessToken, data.user.familyId, data.user.role);
      await queryClient.invalidateQueries({ queryKey: ["family"] });
      router.push("/family");
    },
    onError: (error) => notify.error(error),
  });
}

export function useUpdateFamily() {
  const queryClient = useQueryClient();
  const notify = useNotify();

  return useMutation({
    mutationFn: (input: UpdateFamilyInput) => updateFamily(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["family", "current"] });
      notify.success("family.updated");
    },
    onError: (error) => notify.error(error),
  });
}
