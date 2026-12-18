"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { leaveFamily, refreshSession } from "@/api/families";
import { useNotify } from "@/hooks/use-notify";
import { createChild, fetchMembers, removeMember } from "@/api/members";

async function storeSession(
  update: (data: { accessToken: string; familyId: string | null; role: "owner" | "member" | null }) => Promise<unknown>,
  accessToken: string,
  familyId: string | null,
  role: "owner" | "member" | null,
) {
  await update({ accessToken, familyId, role });
}

export function useMembers() {
  const { data: session, status, update } = useSession();
  const router = useRouter();
  const handledLoss = useRef(false);
  const members = useQuery({
    queryKey: ["members"],
    enabled: status === "authenticated" && Boolean(session?.familyId),
    queryFn: fetchMembers,
  });

  useEffect(() => {
    if (handledLoss.current) return;
    if (!axios.isAxiosError(members.error) || members.error.response?.status !== 403) return;
    handledLoss.current = true;
    let active = true;
    void (async () => {
      try {
        const refreshed = await refreshSession();
        if (!active) return;
        await storeSession(update, refreshed.accessToken, refreshed.user.familyId, refreshed.user.role);
        if (!refreshed.user.familyId) router.replace("/family");
      } catch {
        if (active) router.replace("/auth/signin");
      }
    })();
    return () => {
      active = false;
    };
  }, [members.error, router, update]);

  return members;
}

export function useCreateChild() {
  const queryClient = useQueryClient();
  const notify = useNotify();
  return useMutation({
    mutationFn: createChild,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["members"] });
      notify.success("members.childSaved");
    },
    onError: (error) => notify.error(error),
  });
}

export function useRemoveMember() {
  const queryClient = useQueryClient();
  const { update } = useSession();
  const router = useRouter();
  const notify = useNotify();

  return useMutation({
    mutationFn: (userId: string) => removeMember(userId),
    onSuccess: async (data) => {
      if ("accessToken" in data) {
        await storeSession(update, data.accessToken, data.user.familyId, data.user.role);
        await queryClient.clear();
        router.push("/family");
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["members"] });
      notify.success("members.removed");
    },
    onError: (error) => notify.error(error),
  });
}

export function useLeaveFamily() {
  const queryClient = useQueryClient();
  const { update } = useSession();
  const router = useRouter();
  const notify = useNotify();

  return useMutation({
    mutationFn: leaveFamily,
    onSuccess: async (data) => {
      await storeSession(update, data.accessToken, data.user.familyId, data.user.role);
      await queryClient.clear();
      router.push("/family");
    },
    onError: (error) => notify.error(error),
  });
}
