"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { carryBalance, downloadYear, importWorkbook, previewWorkbook, type AssigneeMapping } from "@/api/transfers";
import { useNotify } from "@/hooks/use-notify";

export function usePreviewWorkbook() {
  const notify = useNotify();
  return useMutation({
    mutationFn: previewWorkbook,
    onError: (error) => notify.error(error),
  });
}

export function useImportWorkbook() {
  const queryClient = useQueryClient();
  const notify = useNotify();
  return useMutation({
    mutationFn: ({ content, mapping }: { content: string; mapping: AssigneeMapping[] }) => importWorkbook(content, mapping),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
      await queryClient.invalidateQueries({ queryKey: ["ledger"] });
      await queryClient.invalidateQueries({ queryKey: ["expenses"] });
      await queryClient.invalidateQueries({ queryKey: ["limits"] });
      notify.success("transfers.imported", {
        created: result.created,
        categories: result.categoriesCreated,
        skipped: result.skipped,
      });
    },
    onError: (error) => notify.error(error),
  });
}

export function useCarryBalance() {
  const queryClient = useQueryClient();
  const notify = useNotify();
  return useMutation({
    mutationFn: carryBalance,
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
      await queryClient.invalidateQueries({ queryKey: ["ledger"] });
      await queryClient.invalidateQueries({ queryKey: ["expenses"] });
      await queryClient.invalidateQueries({ queryKey: ["limits"] });
      notify.success(result.carried ? "transfers.carried" : result.already ? "transfers.alreadyCarried" : "transfers.noDeficit");
    },
    onError: (error) => notify.error(error),
  });
}

export function useDownloadYear() {
  const notify = useNotify();
  return useMutation({
    mutationFn: ({ year, locale }: { year: number; locale: string }) => downloadYear(year, locale),
    onError: (error) => notify.error(error),
  });
}
