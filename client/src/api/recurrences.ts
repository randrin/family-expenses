import { api } from "@/api/client";

export type RecurrenceView = {
  id: string;
  categoryId: string;
  assigneeUserId: string | null;
  amountMinor: number;
  day: number;
  startOn: string;
  endOn: string;
};

export type RecurrenceInput = {
  categoryId: string;
  amountMinor: number;
  assigneeUserId: string | null;
  day: number;
  startMonth: string;
  endMonth: string;
};

export type GenerateRecurrencesResult = {
  created: number;
  skipped: number;
};

export async function fetchRecurrences() {
  const { data } = await api.get<RecurrenceView[]>("/recurrences");
  return data;
}

export async function createRecurrence(input: RecurrenceInput) {
  const { data } = await api.post<RecurrenceView>("/recurrences", input);
  return data;
}

export async function deleteRecurrence(id: string) {
  const { data } = await api.delete<{ removed: true }>(`/recurrences/${id}`);
  return data;
}

export async function generateRecurrences(year: number, month: number) {
  const { data } = await api.post<GenerateRecurrencesResult>("/recurrences/generate", { year, month });
  return data;
}
