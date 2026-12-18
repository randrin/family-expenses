import axios from "axios";
import { api } from "@/api/client";
import type { CategoryGroup } from "@/schemas/category.schema";

export type WorkbookPreview = {
  years: number[];
  assignees: string[];
  categories: { name: string; direction: "in" | "out"; group: CategoryGroup; existing: boolean }[];
  movements: number;
  skippedRef: number;
};

export type ImportResult = {
  created: number;
  skipped: number;
  categoriesCreated: number;
  skippedRef: number;
};

export type CarryResult = {
  carried: boolean;
  already: boolean;
  balanceMinor: number;
  amountMinor: number;
};

export type AssigneeMapping = { label: string; userId: string | null };

export async function previewWorkbook(content: string) {
  const { data } = await api.post<WorkbookPreview>("/transfers/preview", { content });
  return data;
}

export async function importWorkbook(content: string, mapping: AssigneeMapping[]) {
  const { data } = await api.post<ImportResult>("/transfers/import", { content, mapping });
  return data;
}

export async function carryBalance(year: number) {
  const { data } = await api.post<CarryResult>("/transfers/carry", { year });
  return data;
}

export async function downloadYear(year: number, locale: string) {
  try {
    const response = await api.get<Blob>("/transfers/export", {
      params: { year, locale },
      responseType: "blob",
    });
    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = `foyer-${year}.xlsx`;
    link.click();
    URL.revokeObjectURL(url);
  } catch (error) {
    throw await readableError(error);
  }
}

async function readableError(error: unknown) {
  if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
    const text = await error.response.data.text();
    try {
      error.response.data = JSON.parse(text);
    } catch {
      error.response.data = { message: "error.generic" };
    }
  }
  return error;
}
