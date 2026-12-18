"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { createLimit, deleteLimit, fetchLimits, updateLimit, type LimitInput, type LimitUpdate } from "@/api/limits";
import { useNotify } from "@/hooks/use-notify";

export function useLimits(year: number | null, month: number | null) {
  const { data: session, status } = useSession();
  return useQuery({
    queryKey: ["limits", year, month],
    enabled: status === "authenticated" && Boolean(session?.familyId) && year !== null && month !== null,
    queryFn: () => fetchLimits(year as number, month as number),
  });
}

export function useCreateLimit() {
  const queryClient = useQueryClient();
  const notify = useNotify();
  return useMutation({
    mutationFn: (input: LimitInput) => createLimit(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["limits"] });
      notify.success("limits.saved");
    },
    onError: (error) => notify.error(error),
  });
}

export function useUpdateLimit() {
  const queryClient = useQueryClient();
  const notify = useNotify();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: LimitUpdate }) => updateLimit(id, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["limits"] });
      notify.success("limits.saved");
    },
    onError: (error) => notify.error(error),
  });
}

export function useDeleteLimit() {
  const queryClient = useQueryClient();
  const notify = useNotify();
  return useMutation({
    mutationFn: (id: string) => deleteLimit(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["limits"] });
      notify.success("limits.removed");
    },
    onError: (error) => notify.error(error),
  });
}
