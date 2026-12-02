import { create } from "zustand";

export type CategoryViewMode = "table" | "grid";

type UiState = {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  categoryView: CategoryViewMode;
  setCategoryView: (view: CategoryViewMode) => void;
  ledgerYear: number | null;
  setLedgerYear: (year: number) => void;
};

export const useUiStore = create<UiState>((set) => ({
  sidebarOpen: true,
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  categoryView: "table",
  setCategoryView: (categoryView) => set({ categoryView }),
  ledgerYear: null,
  setLedgerYear: (ledgerYear) => set({ ledgerYear }),
}));
