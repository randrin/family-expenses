"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { useSession } from "next-auth/react";
import { useEffect, useRef } from "react";
import { fetchAdminFamilies, fetchAdminUsers, updatePlatformRole, type PlatformRole } from "@/api/admin";
import { refreshSession } from "@/api/families";
import { useNotify } from "@/hooks/use-notify";

export function useAdminFamilies() {
  const { status, data, update } = useSession();
  const lostAccess = useRef(false);
  const families = useQuery({
    queryKey: ["admin", "families"],
    enabled: status === "authenticated" && data?.platformRole === "super-admin",
    queryFn: fetchAdminFamilies,
  });

  useEffect(() => {
    if (lostAccess.current) return;
    if (!axios.isAxiosError(families.error) || families.error.response?.status !== 403) return;
    lostAccess.current = true;
    void refreshSession().then((next) =>
      update({
        accessToken: next.accessToken,
        familyId: next.user.familyId,
        role: next.user.role,
        platformRole: next.user.platformRole,
      }),
    );
  }, [families.error, update]);

  return families;
}

export function useAdminUsers() {
  const { status, data } = useSession();
  return useQuery({
    queryKey: ["admin", "users"],
    enabled: status === "authenticated" && data?.platformRole === "super-admin",
    queryFn: fetchAdminUsers,
  });
}

export function useUpdatePlatformRole() {
  const queryClient = useQueryClient();
  const notify = useNotify();
  return useMutation({
    mutationFn: ({ userId, platformRole }: { userId: string; platformRole: PlatformRole }) =>
      updatePlatformRole(userId, platformRole),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      notify.success("admin.updated");
    },
    onError: (error) => notify.error(error),
  });
}
