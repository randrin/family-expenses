"use client";

import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { fetchLedger } from "@/api/ledger";

export function useLedger(year: number | null, filters?: { categoryId?: string | null; assignee?: string | null }) {
  const { data: session, status } = useSession();
  const categoryId = filters?.categoryId || null;
  const assignee = filters?.assignee || null;
  const scoped = Boolean(categoryId || assignee);
  return useQuery({
    queryKey: scoped ? ["ledger", year, categoryId, assignee] : ["ledger", year],
    enabled: status === "authenticated" && Boolean(session?.familyId) && year !== null,
    queryFn: () => fetchLedger(year as number, { categoryId, assignee }),
  });
}
