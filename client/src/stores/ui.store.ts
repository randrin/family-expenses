import { create } from "zustand";

export type CategoryViewMode = "table" | "grid";

type UiState = {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  categoryView: CategoryViewMode;
  setCategoryView: (view: CategoryViewMode) => void;
  ledgerYear: number | null;
  setLedgerYear: (year: number) => void;
  ledgerMonth: number | null;
  setLedgerMonth: (month: number) => void;
  ledgerCategoryId: string | null;
  setLedgerCategoryId: (categoryId: string | null) => void;
  ledgerAssignee: string | null;
  setLedgerAssignee: (assignee: string | null) => void;
  movementCategoryId: string | null;
  setMovementCategoryId: (categoryId: string | null) => void;
  movementAssignee: string | null;
  setMovementAssignee: (assignee: string | null) => void;
  movementStatus: "posted" | "void" | "all";
  setMovementStatus: (status: "posted" | "void" | "all") => void;
  movementNote: string;
  setMovementNote: (note: string) => void;
};

export const useUiStore = create<UiState>((set) => ({
  sidebarOpen: true,
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  categoryView: "table",
  setCategoryView: (categoryView) => set({ categoryView }),
  ledgerYear: null,
  setLedgerYear: (ledgerYear) => set({ ledgerYear }),
  ledgerMonth: null,
  setLedgerMonth: (ledgerMonth) => set({ ledgerMonth }),
  ledgerCategoryId: null,
  setLedgerCategoryId: (ledgerCategoryId) => set({ ledgerCategoryId }),
  ledgerAssignee: null,
  setLedgerAssignee: (ledgerAssignee) => set({ ledgerAssignee }),
  movementCategoryId: null,
  setMovementCategoryId: (movementCategoryId) => set({ movementCategoryId }),
  movementAssignee: null,
  setMovementAssignee: (movementAssignee) => set({ movementAssignee }),
  movementStatus: "posted",
  setMovementStatus: (movementStatus) => set({ movementStatus }),
  movementNote: "",
  setMovementNote: (movementNote) => set({ movementNote }),
}));
