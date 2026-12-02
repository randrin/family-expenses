"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { createCategory, deleteCategory, fetchCategories, updateCategory, type CategoryPayload } from "@/api/categories";
import { refreshSession } from "@/api/families";
import { useNotify } from "@/hooks/use-notify";

async function storeSession(
  update: (data: { accessToken: string; familyId: string | null; role: "owner" | "member" | null }) => Promise<unknown>,
  accessToken: string,
  familyId: string | null,
  role: "owner" | "member" | null,
) {
  await update({ accessToken, familyId, role });
}

export function useCategories() {
  const { data: session, status, update } = useSession();
  const router = useRouter();
  const handledLoss = useRef(false);
  const categories = useQuery({
    queryKey: ["categories"],
    enabled: status === "authenticated" && Boolean(session?.familyId),
    queryFn: fetchCategories,
  });

  useEffect(() => {
    if (handledLoss.current) return;
    if (!axios.isAxiosError(categories.error) || categories.error.response?.status !== 403) return;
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
  }, [categories.error, router, update]);

  return categories;
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  const notify = useNotify();
  return useMutation({
    mutationFn: (input: CategoryPayload) => createCategory(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
      notify.success("categories.created");
    },
    onError: (error) => notify.error(error),
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();
  const notify = useNotify();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: CategoryPayload }) => updateCategory(id, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
      notify.success("categories.updated");
    },
    onError: (error) => notify.error(error),
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  const notify = useNotify();
  return useMutation({
    mutationFn: (id: string) => deleteCategory(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
      notify.success("categories.deleted");
    },
    onError: (error) => notify.error(error),
  });
}
