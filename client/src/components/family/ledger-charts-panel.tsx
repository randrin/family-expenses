"use client";

import { enUS, fr as frLocale } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";
import { useEffect } from "react";
import type { CategoryView } from "@/api/categories";
import type { MemberView } from "@/api/members";
import { LedgerCharts } from "@/components/family/ledger-charts";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useCategories } from "@/hooks/use-categories";
import { useCurrentFamily } from "@/hooks/use-family";
import { useLedger } from "@/hooks/use-ledger";
import { useMembers } from "@/hooks/use-members";
import { useLocale, useTranslator } from "@/i18n/provider";
import { monthsForAssignee, monthsForCategory, subtractMonths, sumMonths, totalOf, type LedgerCell } from "@/lib/ledger";
import { useUiStore } from "@/stores/ui.store";

export function LedgerChartsPanel() {
  const t = useTranslator();
  const { locale } = useLocale();
  const family = useCurrentFamily();
  const year = useUiStore((state) => state.ledgerYear);
  const month = useUiStore((state) => state.ledgerMonth);
  const setLedgerYear = useUiStore((state) => state.setLedgerYear);
  const setLedgerMonth = useUiStore((state) => state.setLedgerMonth);
  const categories = useCategories();
  const members = useMembers();
  const ledger = useLedger(year);

  useEffect(() => {
    const today = new Date();
    if (year === null) setLedgerYear(today.getFullYear());
    if (month === null) setLedgerMonth(today.getMonth() + 1);
  }, [year, month, setLedgerYear, setLedgerMonth]);

  const pending = year === null || month === null || family.isPending || categories.isLoading || members.isLoading || ledger.isLoading;
  const failed = family.isError || categories.isError || members.isError || ledger.isError;
  const currency = family.data?.currency || "EUR";

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-lg font-semibold tracking-tight">{t("nav.charts")}</h1>
        {year !== null && month !== null ? (
          <PeriodPicker
            year={year}
            month={month}
            locale={locale}
            label={`${t("grid.month")} ${t("grid.year")}`}
            onChange={(nextYear, nextMonth) => {
              setLedgerYear(nextYear);
              setLedgerMonth(nextMonth);
            }}
          />
        ) : null}
      </div>
      {pending ? <p className="text-sm text-muted-foreground">{t("grid.loading")}</p> : null}
      {failed ? <p className="text-sm text-destructive">{t("grid.loadError")}</p> : null}
      {!pending && !failed && month !== null && categories.data && members.data && ledger.data ? (
        <ChartsBody
          categories={categories.data}
          members={members.data.members}
          cells={ledger.data.cells.filter((cell) => cell.month === month)}
          currency={ledger.data.currency || currency}
          locale={locale}
        />
      ) : null}
    </section>
  );
}

function ChartsBody({
  categories,
  members,
  cells,
  currency,
  locale,
}: {
  categories: CategoryView[];
  members: MemberView[];
  cells: LedgerCell[];
  currency: string;
  locale: string;
}) {
  const t = useTranslator();
  const numberLocale = locale === "en" ? "en-GB" : "fr-FR";
  const format = (amount: number) =>
    new Intl.NumberFormat(numberLocale, { style: "currency", currency }).format(amount / 100);
  const memberPeople = members.map((member) => ({ id: member.userId, name: personName(member) }));
  const names = [t("grid.general"), ...memberPeople.map((person) => person.name)];
  const { roots, childrenByParent } = groupCategories(categories);
  const incomeIds = new Set(categories.filter((category) => category.direction === "in").map((category) => category.id));
  const outflowIds = new Set(categories.filter((category) => category.direction === "out").map((category) => category.id));
  const memberIncome = memberPeople.map((person) => monthsForAssignee(cells, incomeIds, person.id));
  const memberOutflow = memberPeople.map((person) => monthsForAssignee(cells, outflowIds, person.id));
  const memberBalance = memberIncome.map((row, index) => subtractMonths(row, memberOutflow[index] ?? []));

  return (
    <LedgerCharts
      names={names}
      income={[sumMonths(memberIncome), ...memberIncome]}
      outflow={[sumMonths(memberOutflow), ...memberOutflow]}
      balance={[sumMonths(memberBalance), ...memberBalance]}
      format={format}
      currency={currency}
      locale={locale}
      categories={roots.map((root) => {
        const children = childrenByParent.get(root.id) ?? [];
        const amount =
          totalOf(monthsForCategory(cells, root.id)) + children.reduce((sum, child) => sum + totalOf(monthsForCategory(cells, child.id)), 0);
        return { id: root.id, name: root.name, amount, color: root.color, direction: root.direction };
      })}
      subcategories={roots.flatMap((root) =>
        (childrenByParent.get(root.id) ?? []).map((child) => ({
          id: child.id,
          name: `${root.name} · ${child.name}`,
          amount: totalOf(monthsForCategory(cells, child.id)),
          color: child.color,
          direction: child.direction,
        })),
      )}
    />
  );
}

function PeriodPicker({
  year,
  month,
  locale,
  label,
  onChange,
}: {
  year: number;
  month: number;
  locale: string;
  label: string;
  onChange: (year: number, month: number) => void;
}) {
  const shown = new Date(year, month - 1, 1);
  const period = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "fr-FR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className="w-48 justify-start font-normal capitalize" aria-label={label}>
          <CalendarIcon />
          {period}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="end">
        <Calendar
          month={shown}
          captionLayout="dropdown"
          startMonth={new Date(2000, 0)}
          endMonth={new Date(2100, 11)}
          locale={locale === "en" ? enUS : frLocale}
          classNames={{ month_grid: "hidden" }}
          onMonthChange={(date) => onChange(date.getFullYear(), date.getMonth() + 1)}
        />
      </PopoverContent>
    </Popover>
  );
}

function personName(member: Pick<MemberView, "firstName" | "lastName" | "displayName">) {
  const named = [member.lastName, member.firstName].map((part) => part.trim()).filter(Boolean).join(" ");
  return named || member.displayName;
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
