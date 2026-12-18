"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { createExpense, fetchExpenses, recordExpense, voidExpense, type ExpenseFilters, type ExpenseInput, type MovementInput } from "@/api/expenses";
import { useNotify } from "@/hooks/use-notify";

export function useCreateExpense(year: number) {
  const queryClient = useQueryClient();
  const notify = useNotify();
  return useMutation({
    mutationFn: (input: ExpenseInput) => createExpense(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["ledger", year] });
      await queryClient.invalidateQueries({ queryKey: ["expenses"] });
      await queryClient.invalidateQueries({ queryKey: ["limits"] });
      notify.success("grid.amountSaved");
    },
    onError: (error) => notify.error(error),
  });
}

export function useExpenses(filters: ExpenseFilters | null) {
  const { data: session, status } = useSession();
  return useQuery({
    queryKey: ["expenses", filters],
    enabled: status === "authenticated" && Boolean(session?.familyId) && filters !== null,
    queryFn: () => fetchExpenses(filters as ExpenseFilters),
  });
}

export function useRecordExpense() {
  const queryClient = useQueryClient();
  const notify = useNotify();
  return useMutation({
    mutationFn: (input: MovementInput) => recordExpense(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["expenses"] });
      await queryClient.invalidateQueries({ queryKey: ["ledger"] });
      await queryClient.invalidateQueries({ queryKey: ["limits"] });
      notify.success("movements.saved");
    },
    onError: (error) => notify.error(error),
  });
}

export function useVoidExpense() {
  const queryClient = useQueryClient();
  const notify = useNotify();
  return useMutation({
    mutationFn: (id: string) => voidExpense(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["expenses"] });
      await queryClient.invalidateQueries({ queryKey: ["ledger"] });
      await queryClient.invalidateQueries({ queryKey: ["limits"] });
      notify.success("movements.voided");
    },
    onError: (error) => notify.error(error),
  });
}
