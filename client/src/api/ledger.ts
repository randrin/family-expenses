import { api } from "@/api/client";
import type { LedgerCell } from "@/lib/ledger";

export type LedgerView = {
  year: number;
  currency: string;
  cells: LedgerCell[];
};

export async function fetchLedger(year: number) {
  const { data } = await api.get<LedgerView>("/expenses/ledger", { params: { year } });
  return data;
}
