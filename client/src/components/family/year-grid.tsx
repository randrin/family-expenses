"use client";

import { ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import { useSession } from "next-auth/react";
import { useEffect, useState, type ReactNode } from "react";
import type { CategoryLayoutView } from "@/api/category-layouts";
import type { CategoryView } from "@/api/categories";
import type { MemberView } from "@/api/members";
import type { ExpenseInput } from "@/api/expenses";
import { AmountCell } from "@/components/family/amount-cell";
import { GridLayoutDialog } from "@/components/family/grid-layout-dialog";
import { YearIndicators } from "@/components/family/year-indicators";
import { Button } from "@/components/ui/button";
import { useCategories } from "@/hooks/use-categories";
import { useCategoryLayouts } from "@/hooks/use-category-layouts";
import { useCreateExpense } from "@/hooks/use-expenses";
import { useLedger } from "@/hooks/use-ledger";
import { useMembers } from "@/hooks/use-members";
import { useLocale, useTranslator } from "@/i18n/provider";
import { monthsFor, monthsForCategory, monthsForAssignee, subtractMonths, sumMonths, type LedgerCell } from "@/lib/ledger";
import { useUiStore } from "@/stores/ui.store";

const columnCount = 14;
const selectClassName = "h-9 w-full rounded-md border border-input bg-background px-3";

type Person = { id: string | null; name: string };

export function YearGrid({ currency, view }: { currency: string; view: "charts" | "grid" }) {
  const t = useTranslator();
  const { locale } = useLocale();
  const { data: session } = useSession();
  const [configuring, setConfiguring] = useState(false);
  const year = useUiStore((state) => state.ledgerYear);
  const setLedgerYear = useUiStore((state) => state.setLedgerYear);
  const categoryId = useUiStore((state) => state.ledgerCategoryId);
  const setCategoryId = useUiStore((state) => state.setLedgerCategoryId);
  const assignee = useUiStore((state) => state.ledgerAssignee);
  const setAssignee = useUiStore((state) => state.setLedgerAssignee);
  const categories = useCategories();
  const members = useMembers();
  const layouts = useCategoryLayouts();
  const ledger = useLedger(year, view === "grid" ? { categoryId, assignee } : undefined);
  const owner = session?.role === "owner";

  useEffect(() => {
    if (year === null) setLedgerYear(new Date().getFullYear());
  }, [year, setLedgerYear]);

  const months = monthLabels(locale);
  const pending = year === null || categories.isLoading || members.isLoading || ledger.isLoading || (view === "grid" && layouts.isLoading);
  const failed = categories.isError || members.isError || ledger.isError || (view === "grid" && layouts.isError);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">{t(view === "grid" ? "nav.grid" : "grid.title")}</h2>
        <div className="flex items-center gap-1">
          {view === "grid" && owner ? (
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={t("grid.configure")}
              disabled={!categories.data || !members.data}
              onClick={() => setConfiguring(true)}
            >
              <SlidersHorizontal />
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t("grid.previous")}
            disabled={year === null || year <= 2000}
            onClick={() => year !== null && setLedgerYear(year - 1)}
          >
            <ChevronLeft />
          </Button>
          <span className="min-w-14 text-center text-sm font-medium tabular-nums">{year ?? "—"}</span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t("grid.next")}
            disabled={year === null || year >= 2100}
            onClick={() => year !== null && setLedgerYear(year + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
      {view === "grid" ? <div className="flex flex-wrap gap-3">
        <label className="flex min-w-44 flex-col gap-1 text-sm">
          {t("grid.category")}
          <select className={selectClassName} value={categoryId ?? ""} onChange={(event) => setCategoryId(event.target.value || null)}>
            <option value="">{t("movements.filterCategory")}</option>
            {(categories.data ?? []).map((category) => {
              const parent = category.parentId ? categories.data?.find((item) => item.id === category.parentId) : undefined;
              return (
                <option key={category.id} value={category.id}>
                  {parent ? `${parent.name} · ${category.name}` : category.name}
                </option>
              );
            })}
          </select>
        </label>
        <label className="flex min-w-44 flex-col gap-1 text-sm">
          {t("movements.assignee")}
          <select className={selectClassName} value={assignee ?? ""} onChange={(event) => setAssignee(event.target.value || null)}>
            <option value="">{t("movements.filterAssignee")}</option>
            <option value="general">{t("grid.general")}</option>
            {(members.data?.members ?? []).map((member) => (
              <option key={member.userId} value={member.userId}>
                {personName(member)}
              </option>
            ))}
          </select>
        </label>
        {categoryId || assignee ? (
          <Button
            type="button"
            variant="outline"
            className="self-end"
            onClick={() => {
              setCategoryId(null);
              setAssignee(null);
            }}
          >
            {t("grid.reset")}
          </Button>
        ) : null}
      </div> : null}

      {pending ? <p className="text-sm text-muted-foreground">{t("grid.loading")}</p> : null}
      {failed ? <p className="text-sm text-destructive">{t("grid.loadError")}</p> : null}
      {!pending && !failed && categories.data && members.data && ledger.data && view === "charts" ? (
        <YearIndicators
          cells={ledger.data.cells}
          categories={categories.data}
          currency={ledger.data.currency || currency}
          locale={locale}
          months={months}
          people={[
            { id: null, name: t("grid.general") },
            ...members.data.members.map((member) => ({ id: member.userId, name: personName(member) })),
          ]}
        />
      ) : null}
      {!pending && !failed && categories.data && members.data && layouts.data && ledger.data && view === "grid" ? (
        <LedgerTable
          categories={categories.data}
          members={members.data.members}
          layouts={layouts.data}
          cells={ledger.data.cells}
          currency={ledger.data.currency || currency}
          locale={locale}
          months={months}
          year={ledger.data.year}
          editorUserId={session?.user?.id ?? null}
          categoryId={categoryId}
          assignee={assignee}
        />
      ) : null}
      {view === "grid" && owner && categories.data && members.data && layouts.data ? (
        <GridLayoutDialog
          open={configuring}
          onOpenChange={setConfiguring}
          categories={categories.data}
          members={members.data.members}
          layouts={layouts.data}
        />
      ) : null}
    </section>
  );
}

function LedgerTable({
  categories,
  members,
  layouts,
  cells,
  currency,
  locale,
  months,
  year,
  editorUserId,
  categoryId,
  assignee,
}: {
  categories: CategoryView[];
  members: MemberView[];
  layouts: CategoryLayoutView[];
  cells: LedgerCell[];
  currency: string;
  locale: string;
  months: string[];
  year: number;
  editorUserId: string | null;
  categoryId: string | null;
  assignee: string | null;
}) {
  const t = useTranslator();
  const create = useCreateExpense(year);
  const [editing, setEditing] = useState<CellTarget | null>(null);
  const memberPeople: Person[] = members.map((member) => ({ id: member.userId, name: personName(member) }));
  const people: Person[] = [{ id: null, name: t("grid.general") }, ...memberPeople];
  const { roots, childrenByParent } = groupCategories(categories);
  const membersByChild = placedMembers(categories, members, layouts);
  const incomeRoots = roots.filter((category) => category.direction === "in");
  const outflowRoots = roots.filter((category) => category.direction === "out");
  const incomeIds = new Set(categories.filter((category) => category.direction === "in").map((category) => category.id));
  const outflowIds = new Set(categories.filter((category) => category.direction === "out").map((category) => category.id));
  const memberIncome = memberPeople.map((person) => monthsForAssignee(cells, incomeIds, person.id));
  const memberOutflow = memberPeople.map((person) => monthsForAssignee(cells, outflowIds, person.id));
  const memberBalance = memberIncome.map((row, index) => subtractMonths(row, memberOutflow[index] ?? []));
  const income = [sumMonths(memberIncome), ...memberIncome];
  const outflow = [sumMonths(memberOutflow), ...memberOutflow];
  const balance = [sumMonths(memberBalance), ...memberBalance];
  const summary = summaryFor(assignee, people, memberPeople, income, outflow, balance, cells, incomeIds, outflowIds);
  const incomeLines = linesFor(incomeRoots, childrenByParent).filter((line) => lineMatches(line, categoryId, categories));
  const outflowLines = linesFor(outflowRoots, childrenByParent).filter((line) => lineMatches(line, categoryId, categories));
  const format = (amount: number) => formatMinor(amount, currency, locale);

  function saveAmount(input: ExpenseInput) {
    create.mutate(input, { onSuccess: () => setEditing(null) });
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-max min-w-full border-collapse text-sm">
        <caption className="sr-only">{t("grid.title")}</caption>
        <thead>
          <tr className="border-b border-border text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <th className="sticky left-0 z-30 w-52 min-w-52 bg-background px-3 py-2" />
            <th className="sticky left-52 z-30 w-36 min-w-36 bg-background px-3 py-2" />
            {months.map((month, index) => (
              <th key={index} className="px-3 py-2 text-right font-semibold">
                {month}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <PeopleRows
            section="income"
            label={t("grid.incomeSummary")}
            people={summary.people}
            rows={summary.income}
            format={format}
            labelClass="bg-background font-semibold uppercase"
            rowClass="bg-sky-100 dark:bg-sky-950"
          />
          <PeopleRows
            section="outflow"
            label={t("grid.outflowSummary")}
            people={summary.people}
            rows={summary.outflow}
            format={format}
            labelClass="bg-background font-semibold uppercase"
            rowClass="bg-emerald-100 dark:bg-emerald-950"
          />
          <PeopleRows
            section="balance"
            label={t("grid.balance")}
            people={summary.people}
            rows={summary.balance}
            format={format}
            labelClass="bg-background font-semibold uppercase"
            rowClass="bg-violet-100 dark:bg-violet-950"
          />
          {incomeLines.length > 0 ? <SectionRow label={t("grid.income")} /> : null}
          {incomeLines.map((line) => (
            <CategoryLines
              key={line.category.id}
              line={line}
              cells={cells}
              format={format}
              members={visibleMembers(membersByChild.get(line.category.id) ?? [], assignee)}
              year={year}
              editorUserId={editorUserId}
              editing={editing}
              pending={create.isPending}
              onEdit={setEditing}
              onCancel={() => setEditing(null)}
              onSave={saveAmount}
            />
          ))}
          {outflowLines.length > 0 ? <SectionRow label={t("grid.outflow")} /> : null}
          {outflowLines.map((line) => (
            <CategoryLines
              key={line.category.id}
              line={line}
              cells={cells}
              format={format}
              members={visibleMembers(membersByChild.get(line.category.id) ?? [], assignee)}
              year={year}
              editorUserId={editorUserId}
              editing={editing}
              pending={create.isPending}
              onEdit={setEditing}
              onCancel={() => setEditing(null)}
              onSave={saveAmount}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

type GridLine = {
  category: CategoryView;
  depth: 0 | 1;
};

type CellTarget = {
  categoryId: string;
  assigneeUserId: string | null;
  month: number;
};

function isEditing(editing: CellTarget | null, categoryId: string, assigneeUserId: string | null, month: number) {
  return editing?.categoryId === categoryId && editing.assigneeUserId === assigneeUserId && editing.month === month;
}

function PeopleRows({
  section,
  label,
  people,
  rows,
  format,
  labelClass,
  rowClass,
  nested = false,
}: {
  section: string;
  label: ReactNode;
  people: Person[];
  rows: number[][];
  format: (amount: number) => string;
  labelClass: string;
  rowClass: string;
  nested?: boolean;
}) {
  return people.map((person, index) => (
    <tr key={`${section}-${person.id ?? "general"}`} className={`border-b border-border/70 ${rowClass}`}>
      {index === 0 ? (
        <th
          rowSpan={people.length}
          className={`sticky left-0 z-20 w-52 min-w-52 border-r border-border px-3 py-2 text-left align-middle ${labelClass} ${nested ? "pl-8" : ""}`}
        >
          {label}
        </th>
      ) : null}
      <th className={`sticky left-52 z-10 w-36 min-w-36 border-r border-border px-3 py-2 text-left font-medium ${rowClass}`}>
        {person.name}
      </th>
      {(rows[index] ?? []).map((amount, monthIndex) => (
        <td key={monthIndex} className="px-3 py-2 text-right tabular-nums">
          {format(amount)}
        </td>
      ))}
    </tr>
  ));
}

function CategoryLines({
  line,
  cells,
  format,
  members,
  year,
  editorUserId,
  editing,
  pending,
  onEdit,
  onCancel,
  onSave,
}: {
  line: GridLine;
  cells: LedgerCell[];
  format: (amount: number) => string;
  members: Person[];
  year: number;
  editorUserId: string | null;
  editing: CellTarget | null;
  pending: boolean;
  onEdit: (cell: CellTarget) => void;
  onCancel: () => void;
  onSave: (input: ExpenseInput) => void;
}) {
  if (line.depth === 0 || members.length === 0) {
    return (
      <CategoryRow
        line={line}
        cells={cells}
        format={format}
        member={null}
        showLabel
        rowSpan={1}
        year={year}
        editable={false}
        editing={editing}
        pending={pending}
        onEdit={onEdit}
        onCancel={onCancel}
        onSave={onSave}
      />
    );
  }
  return members.map((member, index) => (
    <CategoryRow
      key={`${line.category.id}-${member.id}`}
      line={line}
      cells={cells}
      format={format}
      member={member}
      showLabel={index === 0}
      rowSpan={members.length}
      year={year}
      editable={member.id === editorUserId}
      editing={editing}
      pending={pending}
      onEdit={onEdit}
      onCancel={onCancel}
      onSave={onSave}
    />
  ));
}

function CategoryRow({
  line,
  cells,
  format,
  member,
  showLabel,
  rowSpan,
  year,
  editable,
  editing,
  pending,
  onEdit,
  onCancel,
  onSave,
}: {
  line: GridLine;
  cells: LedgerCell[];
  format: (amount: number) => string;
  member: Person | null;
  showLabel: boolean;
  rowSpan: number;
  year: number;
  editable: boolean;
  editing: CellTarget | null;
  pending: boolean;
  onEdit: (cell: CellTarget) => void;
  onCancel: () => void;
  onSave: (input: ExpenseInput) => void;
}) {
  const months = member ? monthsFor(cells, line.category.id, member.id) : monthsForCategory(cells, line.category.id);
  const nested = line.depth === 1;
  const label = <CategoryLabel category={line.category} nested={nested} />;
  return (
    <tr className="border-b border-border/70">
      {member ? (
        <>
          {showLabel ? (
            <th
              rowSpan={rowSpan}
              className={`sticky left-0 z-20 w-52 min-w-52 border-r border-border bg-background px-3 py-2 text-left align-middle font-medium ${nested ? "pl-8" : ""}`}
            >
              {label}
            </th>
          ) : null}
          <th className="sticky left-52 z-10 w-36 min-w-36 border-r border-border bg-background px-3 py-2 text-left font-medium">
            {member.name}
          </th>
        </>
      ) : (
        <th
          colSpan={2}
          className={`sticky left-0 z-20 border-r border-border bg-background px-3 py-2 text-left font-medium ${nested ? "pl-8" : ""}`}
        >
          {label}
        </th>
      )}
      {months.map((amount, monthIndex) =>
        editable ? (
          <AmountCell
            key={monthIndex}
            amountMinor={amount}
            formatted={format(amount)}
            editing={isEditing(editing, line.category.id, member?.id ?? null, monthIndex + 1)}
            year={year}
            monthIndex={monthIndex}
            categoryId={line.category.id}
            assigneeUserId={member?.id ?? null}
            pending={pending}
            onEdit={() => onEdit({ categoryId: line.category.id, assigneeUserId: member?.id ?? null, month: monthIndex + 1 })}
            onCancel={onCancel}
            onSave={onSave}
          />
        ) : (
          <td key={monthIndex} className="px-3 py-2 text-right tabular-nums">
            {format(amount)}
          </td>
        ),
      )}
    </tr>
  );
}

function CategoryLabel({ category, nested = false }: { category: CategoryView; nested?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      {nested ? null : (
        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: category.color }} />
      )}
      {category.name}
    </span>
  );
}

function SectionRow({ label }: { label: string }) {
  return (
    <tr>
      <th colSpan={columnCount} className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide">
        {label}
      </th>
    </tr>
  );
}

function summaryFor(
  assignee: string | null,
  people: Person[],
  memberPeople: Person[],
  income: number[][],
  outflow: number[][],
  balance: number[][],
  cells: LedgerCell[],
  incomeIds: Set<string>,
  outflowIds: Set<string>,
) {
  if (!assignee) return { people, income, outflow, balance };
  if (assignee === "general") {
    const incomeRow = monthsForAssignee(cells, incomeIds, null);
    const outflowRow = monthsForAssignee(cells, outflowIds, null);
    return {
      people: [people[0]],
      income: [incomeRow],
      outflow: [outflowRow],
      balance: [subtractMonths(incomeRow, outflowRow)],
    };
  }
  const index = memberPeople.findIndex((person) => person.id === assignee);
  if (index < 0) return { people, income, outflow, balance };
  return {
    people: [memberPeople[index]],
    income: [income[index + 1] ?? []],
    outflow: [outflow[index + 1] ?? []],
    balance: [balance[index + 1] ?? []],
  };
}

function lineMatches(line: GridLine, categoryId: string | null, categories: CategoryView[]) {
  if (!categoryId) return true;
  if (line.category.id === categoryId || line.category.parentId === categoryId) return true;
  return categories.some((category) => category.id === categoryId && category.parentId === line.category.id);
}

function visibleMembers(members: Person[], assignee: string | null) {
  if (!assignee) return members;
  if (assignee === "general") return [];
  return members.filter((member) => member.id === assignee);
}

function linesFor(roots: CategoryView[], childrenByParent: Map<string, CategoryView[]>): GridLine[] {
  const lines: GridLine[] = [];
  for (const root of roots) {
    lines.push({ category: root, depth: 0 });
    for (const child of childrenByParent.get(root.id) ?? []) {
      lines.push({ category: child, depth: 1 });
    }
  }
  return lines;
}

function personName(member: Pick<MemberView, "firstName" | "lastName" | "displayName">) {
  const named = [member.lastName, member.firstName].map((part) => part.trim()).filter(Boolean).join(" ");
  return named || member.displayName;
}

function placedMembers(categories: CategoryView[], members: MemberView[], layouts: CategoryLayoutView[]) {
  const names = new Map(members.map((member) => [member.userId, personName(member)]));
  const order = new Map(members.map((member, index) => [member.userId, index]));
  const placed = new Map<string, Person[]>();
  for (const layout of layouts) {
    const name = names.get(layout.memberUserId);
    const category = categories.find((item) => item.id === layout.categoryId);
    if (!name || !category?.parentId) continue;
    const people = placed.get(category.id) ?? [];
    people.push({ id: layout.memberUserId, name });
    placed.set(category.id, people);
  }
  for (const people of placed.values()) {
    people.sort((left, right) => (order.get(left.id ?? "") ?? 0) - (order.get(right.id ?? "") ?? 0));
  }
  return placed;
}

function groupCategories(categories: CategoryView[]) {
  const byId = new Map(categories.map((category) => [category.id, category]));
  const childrenByParent = new Map<string, CategoryView[]>();
  const roots: CategoryView[] = [];
  for (const category of categories) {
    if (!category.parentId || !byId.has(category.parentId)) {
      roots.push(category);
      continue;
    }
    const children = childrenByParent.get(category.parentId) ?? [];
    children.push(category);
    childrenByParent.set(category.parentId, children);
  }
  return { roots, childrenByParent };
}

function monthLabels(locale: string) {
  const numberLocale = locale === "en" ? "en-GB" : "fr-FR";
  return Array.from({ length: 12 }, (_, index) =>
    new Intl.DateTimeFormat(numberLocale, { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2020, index, 1))),
  );
}

function formatMinor(amount: number, currency: string, locale: string) {
  const numberLocale = locale === "en" ? "en-GB" : "fr-FR";
  return new Intl.NumberFormat(numberLocale, { style: "currency", currency }).format(amount / 100);
}
