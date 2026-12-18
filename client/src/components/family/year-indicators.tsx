"use client";

import { CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Bar, BarChart } from "recharts";
import type { CategoryView } from "@/api/categories";
import { useTranslator } from "@/i18n/provider";
import { outflowByMember, yearIndicators, type LedgerCell, type SpendingGroup } from "@/lib/ledger";

const incomeColor = "var(--chart-income)";
const outflowColor = "var(--chart-outflow)";
const groupKey: Record<SpendingGroup, "categories.fixed" | "categories.flexible" | "categories.extra" | "categories.savings" | "categories.tontine" | "categories.investment"> = {
  fixed: "categories.fixed",
  flexible: "categories.flexible",
  extra: "categories.extra",
  savings: "categories.savings",
  tontine: "categories.tontine",
  investment: "categories.investment",
};
const groupColor: Record<SpendingGroup, string> = {
  fixed: "#0f766e",
  flexible: "#0369a1",
  extra: "#b45309",
  savings: "#7c3aed",
  tontine: "#be123c",
  investment: "#334155",
};
const memberColors = ["#64748b", "#0f766e", "#0369a1", "#b45309", "#7c3aed", "#be123c", "#0e7490"];

export function YearIndicators({
  cells,
  categories,
  currency,
  locale,
  months,
  people,
}: {
  cells: LedgerCell[];
  categories: CategoryView[];
  currency: string;
  locale: string;
  months: string[];
  people: { id: string | null; name: string }[];
}) {
  const t = useTranslator();
  const indicators = yearIndicators(cells, categories);
  const format = (amount: number) => formatMinor(amount, currency, locale);
  const share = (ratio: number) => (indicators.income > 0 ? formatShare(ratio, locale) : "—");
  const curve = months.map((name, index) => ({
    name,
    income: indicators.incomeMonths[index] ?? 0,
    outflow: indicators.outflowMonths[index] ?? 0,
  }));
  const axis = (amount: number) => formatAxis(amount, currency, locale);
  const groupRows = indicators.outflowByGroup.map((row) => ({
    id: row.id,
    name: t(groupKey[row.id]),
    color: groupColor[row.id],
    amount: row.amount,
  }));
  const memberRows = outflowByMember(cells, categories, people).map((row, index) => ({
    ...row,
    color: memberColors[index % memberColors.length] ?? "#64748b",
  }));

  return (
    <div className="flex flex-col gap-4">
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Indicator label={t("grid.income")} value={format(indicators.income)} />
        <Indicator label={t("grid.outflow")} value={format(indicators.outflow)} />
        <Indicator label={t("grid.consumption")} value={format(indicators.consumption)} />
        <Indicator label={t("categories.savings")} value={format(indicators.savings)} />
        <Indicator label={t("categories.tontine")} value={format(indicators.tontine)} />
        <Indicator label={t("categories.investment")} value={format(indicators.investment)} />
        <Indicator label={t("grid.balance")} value={format(indicators.balance)} />
        <Indicator label={t("grid.monthlyAverage")} value={format(indicators.monthlyAverage)} />
        <Indicator label={t("grid.expenseShare")} value={share(indicators.expenseShare)} />
        <Indicator label={t("grid.remainingShare")} value={share(indicators.remainingShare)} />
      </dl>
      <section className="rounded-lg border border-border p-4" aria-label={t("grid.monthlyCurve")}>
        <h3 className="mb-3 text-sm font-medium">{t("grid.monthlyCurve")}</h3>
        <ul className="sr-only">
          {curve.map((row) => (
            <li key={row.name}>
              {row.name}: {t("grid.income")} {format(row.income)}, {t("grid.outflow")} {format(row.outflow)}
            </li>
          ))}
        </ul>
        <div className="mb-3 flex gap-4 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-2">
            <span className="size-2.5 rounded-sm" style={{ backgroundColor: incomeColor }} />
            {t("grid.income")}
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="size-2.5 rounded-sm" style={{ backgroundColor: outflowColor }} />
            {t("grid.outflow")}
          </span>
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height: 288 }}>
            <LineChart data={curve} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="name" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} axisLine={false} tickLine={false} interval={0} />
              <YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} axisLine={false} tickLine={false} width={80} tickFormatter={axis} />
              <Tooltip content={(props) => <MoneyTooltip active={props.active} label={props.label} payload={props.payload} format={format} />} />
              <Line type="monotone" dataKey="income" name={t("grid.income")} stroke={incomeColor} strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="outflow" name={t("grid.outflow")} stroke={outflowColor} strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section className="rounded-lg border border-border p-4" aria-label={t("grid.outflowByGroup")}>
        <h3 className="mb-3 text-sm font-medium">{t("grid.outflowByGroup")}</h3>
        {groupRows.length === 0 ? (
          <p className="text-sm tabular-nums text-muted-foreground">{format(0)}</p>
        ) : (
          <CategoryShareChart rows={groupRows} format={format} axis={axis} />
        )}
      </section>
      <section className="rounded-lg border border-border p-4" aria-label={t("grid.outflowByMember")}>
        <h3 className="mb-3 text-sm font-medium">{t("grid.outflowByMember")}</h3>
        {memberRows.length === 0 ? (
          <p className="text-sm tabular-nums text-muted-foreground">{format(0)}</p>
        ) : (
          <CategoryShareChart rows={memberRows} format={format} axis={axis} />
        )}
      </section>
    </div>
  );
}

function Indicator({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border px-3 py-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function CategoryShareChart({
  rows,
  format,
  axis,
}: {
  rows: { id: string; name: string; color: string; amount: number }[];
  format: (amount: number) => string;
  axis: (amount: number) => string;
}) {
  const t = useTranslator();
  const height = Math.max(180, rows.length * 36 + 32);
  return (
    <>
      <ul className="sr-only">
        {rows.map((row) => (
          <li key={row.id}>
            {row.name}: {format(row.amount)}
          </li>
        ))}
      </ul>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height }}>
          <BarChart data={rows} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
            <CartesianGrid horizontal={false} stroke="var(--border)" />
            <XAxis type="number" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={axis} />
            <YAxis type="category" dataKey="name" width={148} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <Tooltip content={(props) => <MoneyTooltip active={props.active} label={props.label} payload={props.payload} format={format} />} cursor={{ fill: "var(--muted)" }} />
            <Bar dataKey="amount" name={t("grid.outflow")} radius={[0, 3, 3, 0]} maxBarSize={22}>
              {rows.map((row) => (
                <Cell key={row.id} fill={row.color || outflowColor} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}

function MoneyTooltip({
  active,
  payload,
  label,
  format,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ name?: unknown; value?: unknown; color?: string }>;
  label?: unknown;
  format: (amountMinor: number) => string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 text-sm text-popover-foreground">
      <p className="mb-1 font-medium">{String(label ?? "")}</p>
      {payload.map((item) => {
        const name = String(item.name ?? "");
        return (
          <p key={name} className="text-muted-foreground">
            {name} {format(Number(item.value ?? 0))}
          </p>
        );
      })}
    </div>
  );
}

function formatMinor(amount: number, currency: string, locale: string) {
  const numberLocale = locale === "en" ? "en-GB" : "fr-FR";
  return new Intl.NumberFormat(numberLocale, { style: "currency", currency }).format(amount / 100);
}

function formatAxis(amount: number, currency: string, locale: string) {
  const numberLocale = locale === "en" ? "en-GB" : "fr-FR";
  return new Intl.NumberFormat(numberLocale, { style: "currency", currency, maximumFractionDigits: 0 }).format(amount / 100);
}

function formatShare(ratio: number, locale: string) {
  const numberLocale = locale === "en" ? "en-GB" : "fr-FR";
  return new Intl.NumberFormat(numberLocale, { style: "percent", maximumFractionDigits: 1 }).format(ratio);
}
