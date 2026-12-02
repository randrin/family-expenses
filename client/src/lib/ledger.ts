export type LedgerCell = {
  categoryId: string;
  assigneeUserId: string | null;
  month: number;
  amountMinor: number;
};

export function emptyMonths(): number[] {
  return Array.from({ length: 12 }, () => 0);
}

export function monthsFor(cells: LedgerCell[], categoryId: string, assigneeUserId: string | null): number[] {
  return monthsForAssignee(cells, new Set([categoryId]), assigneeUserId);
}

export function monthsForCategory(cells: LedgerCell[], categoryId: string): number[] {
  const months = emptyMonths();
  for (const cell of cells) {
    if (cell.categoryId !== categoryId || cell.month < 1 || cell.month > 12) continue;
    months[cell.month - 1] += cell.amountMinor;
  }
  return months;
}

export function monthsForAssignee(cells: LedgerCell[], categoryIds: Set<string>, assigneeUserId: string | null): number[] {
  const months = emptyMonths();
  for (const cell of cells) {
    if (cell.assigneeUserId !== assigneeUserId || !categoryIds.has(cell.categoryId)) continue;
    if (cell.month < 1 || cell.month > 12) continue;
    months[cell.month - 1] += cell.amountMinor;
  }
  return months;
}

export function subtractMonths(left: number[], right: number[]): number[] {
  return left.map((amount, index) => amount - (right[index] ?? 0));
}

export function addMonths(left: number[], right: number[]): number[] {
  return left.map((amount, index) => amount + (right[index] ?? 0));
}

export function sumMonths(rows: number[][]): number[] {
  return rows.reduce(addMonths, emptyMonths());
}

export function totalOf(months: number[]): number {
  return months.reduce((sum, amount) => sum + amount, 0);
}

export function averageOf(months: number[]): number {
  return Math.round(totalOf(months) / 12);
}
