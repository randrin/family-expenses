"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import {
  createRecurrence,
  deleteRecurrence,
  fetchRecurrences,
  generateRecurrences,
  type RecurrenceInput,
} from "@/api/recurrences";
import { useNotify } from "@/hooks/use-notify";

export function useRecurrences() {
  const { data: session, status } = useSession();
  return useQuery({
    queryKey: ["recurrences"],
    enabled: status === "authenticated" && Boolean(session?.familyId),
    queryFn: fetchRecurrences,
  });
}

export function useCreateRecurrence() {
  const queryClient = useQueryClient();
  const notify = useNotify();
  return useMutation({
    mutationFn: (input: RecurrenceInput) => createRecurrence(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["recurrences"] });
      notify.success("recurrences.saved");
    },
    onError: (error) => notify.error(error),
  });
}

export function useDeleteRecurrence() {
  const queryClient = useQueryClient();
  const notify = useNotify();
  return useMutation({
    mutationFn: (id: string) => deleteRecurrence(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["recurrences"] });
      notify.success("recurrences.deleted");
    },
    onError: (error) => notify.error(error),
  });
}

export function useGenerateRecurrences() {
  const queryClient = useQueryClient();
  const notify = useNotify();
  return useMutation({
    mutationFn: ({ year, month }: { year: number; month: number }) => generateRecurrences(year, month),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["recurrences"] });
      await queryClient.invalidateQueries({ queryKey: ["expenses"] });
      await queryClient.invalidateQueries({ queryKey: ["ledger"] });
      await queryClient.invalidateQueries({ queryKey: ["limits"] });
      notify.success(result.created === 0 && result.skipped === 0 ? "recurrences.noneThisMonth" : "recurrences.generated", result);
    },
    onError: (error) => notify.error(error),
  });
}
