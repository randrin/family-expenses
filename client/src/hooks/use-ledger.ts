"use client";

import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { fetchLedger } from "@/api/ledger";

export function useLedger(year: number | null) {
  const { data: session, status } = useSession();
  return useQuery({
    queryKey: ["ledger", year],
    enabled: status === "authenticated" && Boolean(session?.familyId) && year !== null,
    queryFn: () => fetchLedger(year as number),
  });
}
