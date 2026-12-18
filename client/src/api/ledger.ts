import { api } from "@/api/client";
import type { LedgerCell } from "@/lib/ledger";

export type LedgerView = {
  year: number;
  currency: string;
  cells: LedgerCell[];
};

export async function fetchLedger(year: number, filters?: { categoryId?: string | null; assignee?: string | null }) {
  const params: { year: number; categoryId?: string; assignee?: string } = { year };
  if (filters?.categoryId) params.categoryId = filters.categoryId;
  if (filters?.assignee) params.assignee = filters.assignee;
  const { data } = await api.get<LedgerView>("/expenses/ledger", { params });
  return data;
}
