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

export type CategoryGroup = "fixed" | "flexible" | "extra" | "savings" | "tontine" | "investment" | "income";
export type SpendingGroup = Exclude<CategoryGroup, "income">;

export type IndicatorCategory = {
  id: string;
  name: string;
  color: string;
  direction: "in" | "out";
  group: CategoryGroup;
  parentId: string | null;
};

export type CategoryShare = {
  id: string;
  name: string;
  color: string;
  amount: number;
};

const spendingGroups: SpendingGroup[] = ["fixed", "flexible", "extra", "savings", "tontine", "investment"];

export type YearIndicators = {
  income: number;
  outflow: number;
  consumption: number;
  savings: number;
  tontine: number;
  investment: number;
  balance: number;
  monthlyAverage: number;
  expenseShare: number;
  remainingShare: number;
  incomeMonths: number[];
  outflowMonths: number[];
  outflowByGroup: { id: SpendingGroup; amount: number }[];
};

export function yearIndicators(cells: LedgerCell[], categories: IndicatorCategory[]): YearIndicators {
  const incomeIds = new Set(categories.filter((category) => category.direction === "in").map((category) => category.id));
  const outflowIds = new Set(categories.filter((category) => category.direction === "out").map((category) => category.id));
  const incomeMonths = monthsForIds(cells, incomeIds);
  const outflowMonths = monthsForIds(cells, outflowIds);
  const income = totalOf(incomeMonths);
  const outflow = totalOf(outflowMonths);
  const balance = income - outflow;
  const consumption = totalOf(monthsForIds(cells, idsForGroup(categories, ["fixed", "flexible", "extra"])));
  const savings = totalOf(monthsForIds(cells, idsForGroup(categories, ["savings"])));
  const tontine = totalOf(monthsForIds(cells, idsForGroup(categories, ["tontine"])));
  const investment = totalOf(monthsForIds(cells, idsForGroup(categories, ["investment"])));
  const outflowByGroup = spendingGroups
    .map((group) => ({ id: group, amount: totalOf(monthsForIds(cells, idsForGroup(categories, [group]))) }))
    .filter((row) => row.amount > 0);

  return {
    income,
    outflow,
    consumption,
    savings,
    tontine,
    investment,
    balance,
    monthlyAverage: averageOf(subtractMonths(incomeMonths, outflowMonths)),
    expenseShare: income > 0 ? consumption / income : 0,
    remainingShare: income > 0 ? balance / income : 0,
    incomeMonths,
    outflowMonths,
    outflowByGroup,
  };
}

export function outflowByMember(
  cells: LedgerCell[],
  categories: IndicatorCategory[],
  people: { id: string | null; name: string }[],
): { id: string; name: string; amount: number }[] {
  const outflowIds = new Set(categories.filter((category) => category.direction === "out").map((category) => category.id));
  return people.map((person) => ({
    id: person.id ?? "general",
    name: person.name,
    amount: totalOf(monthsForAssignee(cells, outflowIds, person.id)),
  }));
}

function idsForGroup(categories: IndicatorCategory[], groups: readonly SpendingGroup[]): Set<string> {
  const selected = new Set<string>(groups);
  return new Set(categories.filter((category) => selected.has(category.group)).map((category) => category.id));
}

function monthsForIds(cells: LedgerCell[], categoryIds: Set<string>): number[] {
  const months = emptyMonths();
  for (const cell of cells) {
    if (!categoryIds.has(cell.categoryId) || cell.month < 1 || cell.month > 12) continue;
    months[cell.month - 1] += cell.amountMinor;
  }
  return months;
}
