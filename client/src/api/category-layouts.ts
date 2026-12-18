import { api } from "@/api/client";

export type CategoryLayoutView = {
  categoryId: string;
  memberUserId: string;
};

export async function fetchCategoryLayouts() {
  const { data } = await api.get<{ layouts: CategoryLayoutView[] }>("/families/current/category-layouts");
  return data.layouts;
}

export async function replaceCategoryLayouts(layouts: CategoryLayoutView[]) {
  const { data } = await api.put<{ layouts: CategoryLayoutView[] }>("/families/current/category-layouts", { layouts });
  return data.layouts;
}
