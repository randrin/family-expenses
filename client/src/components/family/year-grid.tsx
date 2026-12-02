"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import type { CategoryView } from "@/api/categories";
import type { MemberView } from "@/api/members";
import { Button } from "@/components/ui/button";
import { useCategories } from "@/hooks/use-categories";
import { useLedger } from "@/hooks/use-ledger";
import { useMembers } from "@/hooks/use-members";
import { useLocale, useTranslator } from "@/i18n/provider";
import { monthsForCategory, monthsForAssignee, subtractMonths, type LedgerCell } from "@/lib/ledger";
import { useUiStore } from "@/stores/ui.store";

const columnCount = 14;

type Person = { id: string | null; name: string };

export function YearGrid({ currency }: { currency: string }) {
  const t = useTranslator();
  const { locale } = useLocale();
  const year = useUiStore((state) => state.ledgerYear);
  const setLedgerYear = useUiStore((state) => state.setLedgerYear);
  const categories = useCategories();
  const members = useMembers();
  const ledger = useLedger(year);

  useEffect(() => {
    if (year === null) setLedgerYear(new Date().getFullYear());
  }, [year, setLedgerYear]);

  const months = monthLabels(locale);
  const pending = year === null || categories.isLoading || members.isLoading || ledger.isLoading;
  const failed = categories.isError || members.isError || ledger.isError;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">{t("grid.title")}</h2>
        <div className="flex items-center gap-1">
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

      {pending ? <p className="text-sm text-muted-foreground">{t("grid.loading")}</p> : null}
      {failed ? <p className="text-sm text-destructive">{t("grid.loadError")}</p> : null}
      {!pending && !failed && categories.data && members.data && ledger.data ? (
        <LedgerTable
          categories={categories.data}
          members={members.data.members}
          cells={ledger.data.cells}
          currency={ledger.data.currency || currency}
          locale={locale}
          months={months}
        />
      ) : null}
    </section>
  );
}

function LedgerTable({
  categories,
  members,
  cells,
  currency,
  locale,
  months,
}: {
  categories: CategoryView[];
  members: MemberView[];
  cells: LedgerCell[];
  currency: string;
  locale: string;
  months: string[];
}) {
  const t = useTranslator();
  const people: Person[] = [
    { id: null, name: t("grid.general") },
    ...members.map((member) => ({ id: member.userId, name: member.displayName })),
  ];
  const { roots, childrenByParent } = groupCategories(categories);
  const incomeRoots = roots.filter((category) => category.direction === "in");
  const outflowRoots = roots.filter((category) => category.direction === "out");
  const incomeIds = new Set(categories.filter((category) => category.direction === "in").map((category) => category.id));
  const outflowIds = new Set(categories.filter((category) => category.direction === "out").map((category) => category.id));
  const income = people.map((person) => monthsForAssignee(cells, incomeIds, person.id));
  const outflow = people.map((person) => monthsForAssignee(cells, outflowIds, person.id));
  const balancePeople = people.filter((person) => person.id !== null);
  const balance = balancePeople.map((person) =>
    subtractMonths(monthsForAssignee(cells, incomeIds, person.id), monthsForAssignee(cells, outflowIds, person.id)),
  );
  const format = (amount: number) => formatMinor(amount, currency, locale);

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
            label={t("grid.incomeSummary")}
            people={people}
            rows={income}
            format={format}
            labelClass="bg-background font-semibold uppercase"
            rowClass="bg-sky-100 dark:bg-sky-950"
          />
          <PeopleRows
            label={t("grid.outflowSummary")}
            people={people}
            rows={outflow}
            format={format}
            labelClass="bg-background font-semibold uppercase"
            rowClass="bg-emerald-100 dark:bg-emerald-950"
          />
          <PeopleRows
            label={t("grid.balance")}
            people={balancePeople}
            rows={balance}
            format={format}
            labelClass="bg-background font-semibold uppercase"
            rowClass="bg-violet-100 dark:bg-violet-950"
          />
          {incomeRoots.length > 0 ? <SectionRow label={t("grid.income")} /> : null}
          {linesFor(incomeRoots, childrenByParent).map((line) => (
            <CategoryRow key={line.category.id} line={line} cells={cells} format={format} />
          ))}
          {outflowRoots.length > 0 ? <SectionRow label={t("grid.outflow")} /> : null}
          {linesFor(outflowRoots, childrenByParent).map((line) => (
            <CategoryRow key={line.category.id} line={line} cells={cells} format={format} />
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

function PeopleRows({
  label,
  people,
  rows,
  format,
  labelClass,
  rowClass,
  nested = false,
}: {
  label: ReactNode;
  people: Person[];
  rows: number[][];
  format: (amount: number) => string;
  labelClass: string;
  rowClass: string;
  nested?: boolean;
}) {
  return people.map((person, index) => (
    <tr key={person.id ?? "general"} className={`border-b border-border/70 ${rowClass}`}>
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

function CategoryRow({
  line,
  cells,
  format,
}: {
  line: GridLine;
  cells: LedgerCell[];
  format: (amount: number) => string;
}) {
  const months = monthsForCategory(cells, line.category.id);
  const nested = line.depth === 1;
  return (
    <tr className="border-b border-border/70">
      <th
        colSpan={2}
        className={`sticky left-0 z-20 border-r border-border bg-background px-3 py-2 text-left font-medium ${nested ? "pl-8" : ""}`}
      >
        <CategoryLabel category={line.category} nested={nested} />
      </th>
      {months.map((amount, monthIndex) => (
        <td key={monthIndex} className="px-3 py-2 text-right tabular-nums">
          {format(amount)}
        </td>
      ))}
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
