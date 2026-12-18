import { api } from "@/api/client";
import type { CategoryGroup, CategoryInput } from "@/schemas/category.schema";

export type CategoryView = {
  id: string;
  name: string;
  color: string;
  direction: "in" | "out";
  group: CategoryGroup;
  parentId: string | null;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CategoryPayload = {
  name: string;
  color?: string;
  direction?: "in" | "out";
  group?: CategoryGroup;
  parentId?: string;
};

export function toCategoryPayload(input: CategoryInput): CategoryPayload {
  const group = input.direction === "in" ? "income" : input.group;
  return {
    name: input.name,
    color: input.color,
    direction: input.direction,
    ...(group ? { group } : {}),
  };
}

export async function fetchCategories() {
  const { data } = await api.get<CategoryView[]>("/categories");
  return data;
}

export async function createCategory(input: CategoryPayload) {
  const { data } = await api.post<CategoryView>("/categories", input);
  return data;
}

export async function updateCategory(id: string, input: CategoryPayload) {
  const { data } = await api.patch<CategoryView>(`/categories/${id}`, input);
  return data;
}

export async function deleteCategory(id: string) {
  const { data } = await api.delete<{ removed: true }>(`/categories/${id}`);
  return data;
}
