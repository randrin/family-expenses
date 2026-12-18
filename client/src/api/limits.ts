import { api } from "@/api/client";

export type LimitPeriod = "month" | "year";
export type LimitStatus = "ok" | "near" | "over";

export type LimitView = {
  id: string;
  categoryId: string;
  period: LimitPeriod;
  amountMinor: number;
  alertPercent: number;
  spentMinor: number;
  usedPercent: number;
  status: LimitStatus;
};

export type LimitsView = {
  year: number;
  month: number;
  items: LimitView[];
};

export type LimitInput = {
  categoryId: string;
  period: LimitPeriod;
  amountMinor: number;
  alertPercent: number;
};

export type LimitUpdate = {
  amountMinor: number;
  alertPercent: number;
};

export async function fetchLimits(year: number, month: number) {
  const { data } = await api.get<LimitsView>("/limits", { params: { year, month } });
  return data;
}

export async function createLimit(input: LimitInput) {
  const { data } = await api.post<LimitView>("/limits", input);
  return data;
}

export async function updateLimit(id: string, input: LimitUpdate) {
  const { data } = await api.patch<LimitView>(`/limits/${id}`, input);
  return data;
}

export async function deleteLimit(id: string) {
  const { data } = await api.delete<{ removed: true }>(`/limits/${id}`);
  return data;
}
