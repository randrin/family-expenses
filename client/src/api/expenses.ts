import { api } from "@/api/client";

export type ExpenseInput = {
  categoryId: string;
  amountMinor: number;
  spentOn: string;
  assigneeUserId?: string | null;
};

export type ExpenseStatus = "posted" | "void";

export type ExpenseView = {
  id: string;
  categoryId: string;
  assigneeUserId: string | null;
  amountMinor: number;
  currency: string;
  spentOn: string;
  status: ExpenseStatus;
  note: string | null;
  authorUserId: string;
  recurrenceId: string | null;
  voidedAt: string | null;
};

export type ExpenseFilters = {
  year: number;
  month: number;
  categoryId?: string;
  assignee?: string;
  status?: ExpenseStatus;
};

export type MovementInput = ExpenseInput & {
  note?: string;
};

export async function createExpense(input: ExpenseInput) {
  const { data } = await api.post<ExpenseView>("/expenses", {
    categoryId: input.categoryId,
    amountMinor: input.amountMinor,
    spentOn: input.spentOn,
    assigneeUserId: input.assigneeUserId ?? null,
  });
  return data;
}

export async function recordExpense(input: MovementInput) {
  const { data } = await api.post<ExpenseView>("/expenses", {
    categoryId: input.categoryId,
    amountMinor: input.amountMinor,
    spentOn: input.spentOn,
    assigneeUserId: input.assigneeUserId ?? null,
    note: input.note ?? "",
    entry: true,
  });
  return data;
}

export async function fetchExpenses(filters: ExpenseFilters) {
  const { data } = await api.get<ExpenseView[]>("/expenses", { params: filters });
  return data;
}

export async function voidExpense(id: string) {
  const { data } = await api.post<ExpenseView>(`/expenses/${id}/void`);
  return data;
}
