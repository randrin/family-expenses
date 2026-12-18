"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { fetchCategoryLayouts, replaceCategoryLayouts, type CategoryLayoutView } from "@/api/category-layouts";
import { useNotify } from "@/hooks/use-notify";

export function useCategoryLayouts() {
  const { data: session, status } = useSession();
  return useQuery({
    queryKey: ["category-layouts"],
    enabled: status === "authenticated" && Boolean(session?.familyId),
    queryFn: fetchCategoryLayouts,
  });
}

export function useReplaceCategoryLayouts() {
  const queryClient = useQueryClient();
  const notify = useNotify();
  return useMutation({
    mutationFn: (layouts: CategoryLayoutView[]) => replaceCategoryLayouts(layouts),
    onSuccess: async (layouts) => {
      queryClient.setQueryData(["category-layouts"], layouts);
      notify.success("grid.layoutSaved");
    },
    onError: (error) => notify.error(error),
  });
}
