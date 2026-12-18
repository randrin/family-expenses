"use client";

import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useTranslator } from "@/i18n/provider";
import { totalOf } from "@/lib/ledger";

type CategoryAmount = {
  id: string;
  name: string;
  amount: number;
  color: string;
  direction: "in" | "out";
};

type ChartRow = {
  name: string;
  income: number;
  outflow: number;
  balance: number;
};

const incomeColor = "var(--chart-income)";
const outflowColor = "var(--chart-outflow)";
const balanceColor = "var(--chart-balance)";
const deficitColor = "var(--destructive)";

export function LedgerCharts({
  names,
  income,
  outflow,
  balance,
  format,
  currency,
  locale,
  categories,
  subcategories,
}: {
  names: string[];
  income: number[][];
  outflow: number[][];
  balance: number[][];
  format: (amountMinor: number) => string;
  currency: string;
  locale: string;
  categories: CategoryAmount[];
  subcategories: CategoryAmount[];
}) {
  const t = useTranslator();
  const axis = (amountMinor: number) => formatAxis(amountMinor, currency, locale);
  const rows: ChartRow[] = names.map((name, index) => ({
    name,
    income: totalOf(income[index] ?? []),
    outflow: totalOf(outflow[index] ?? []),
    balance: totalOf(balance[index] ?? []),
  }));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartPanel title={t("grid.chartFlow")}>
        <ul className="sr-only">
          {rows.map((row) => (
            <li key={row.name}>
              {row.name}: {t("grid.income")} {format(row.income)}, {t("grid.outflow")} {format(row.outflow)}
            </li>
          ))}
        </ul>
        <div className="mb-3 flex gap-4 text-sm text-muted-foreground">
          <LegendSwatch color={incomeColor} label={t("grid.income")} />
          <LegendSwatch color={outflowColor} label={t("grid.outflow")} />
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 480, height: 288 }}>
            <BarChart data={rows} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="name" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} axisLine={false} tickLine={false} interval={0} />
              <YAxis
                tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                width={80}
                tickFormatter={axis}
              />
              <Tooltip content={(props) => <MoneyTooltip active={props.active} label={props.label} payload={props.payload} format={format} />} cursor={{ fill: "var(--muted)" }} />
              <Bar dataKey="income" name={t("grid.income")} fill={incomeColor} radius={[3, 3, 0, 0]} maxBarSize={28} />
              <Bar dataKey="outflow" name={t("grid.outflow")} fill={outflowColor} radius={[3, 3, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartPanel>
      <ChartPanel title={t("grid.balance")}>
        <ul className="sr-only">
          {rows.map((row) => (
            <li key={row.name}>
              {row.name}: {format(row.balance)}
            </li>
          ))}
        </ul>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 480, height: 288 }}>
            <BarChart data={rows} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="name" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} axisLine={false} tickLine={false} interval={0} />
              <YAxis
                tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                width={80}
                tickFormatter={axis}
                domain={[floorAtZero, ceilAtZero]}
              />
              <Tooltip content={(props) => <MoneyTooltip active={props.active} label={props.label} payload={props.payload} format={format} />} cursor={{ fill: "var(--muted)" }} />
              <Bar dataKey="balance" name={t("grid.balance")} radius={[3, 3, 0, 0]} maxBarSize={28}>
                {rows.map((row) => (
                  <Cell key={row.name} fill={row.balance < 0 ? deficitColor : balanceColor} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartPanel>
      {categories.length > 0 ? (
        <CategoryBars
          title={t("grid.chartCategories")}
          rows={categories}
          series={t("grid.amount")}
          format={format}
          axis={axis}
          directionLabel={(direction) => t(direction === "in" ? "grid.income" : "grid.outflow")}
        />
      ) : null}
      {subcategories.length > 0 ? (
        <CategoryBars
          title={t("grid.chartSubcategories")}
          rows={subcategories}
          series={t("grid.amount")}
          format={format}
          axis={axis}
          directionLabel={(direction) => t(direction === "in" ? "grid.income" : "grid.outflow")}
        />
      ) : null}
    </div>
  );
}

function CategoryBars({
  title,
  rows,
  series,
  format,
  axis,
  directionLabel,
}: {
  title: string;
  rows: CategoryAmount[];
  series: string;
  format: (amountMinor: number) => string;
  axis: (amountMinor: number) => string;
  directionLabel: (direction: CategoryAmount["direction"]) => string;
}) {
  const height = Math.max(220, rows.length * 36 + 48);
  return (
    <ChartPanel title={title}>
      <ul className="sr-only">
        {rows.map((row) => (
          <li key={row.id}>
            {row.name}, {directionLabel(row.direction)}: {format(row.amount)}
          </li>
        ))}
      </ul>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 480, height }}>
          <BarChart data={rows} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
            <CartesianGrid horizontal={false} stroke="var(--border)" />
            <XAxis type="number" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={axis} domain={[floorAtZero, ceilAtZero]} />
            <YAxis
              type="category"
              dataKey="name"
              width={148}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              interval={0}
              tickFormatter={(value) => shorten(String(value))}
            />
            <Tooltip content={(props) => <MoneyTooltip active={props.active} label={props.label} payload={props.payload} format={format} />} cursor={{ fill: "var(--muted)" }} />
            <Bar dataKey="amount" name={series} radius={[0, 3, 3, 0]} maxBarSize={22}>
              {rows.map((row) => (
                <Cell key={row.id} fill={row.color || (row.direction === "in" ? incomeColor : outflowColor)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartPanel>
  );
}

function ChartPanel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-border p-4" aria-label={title}>
      <h3 className="mb-3 text-sm font-medium">{title}</h3>
      {children}
    </section>
  );
}

function LegendSwatch({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="size-2.5 rounded-sm" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}

function shorten(value: string) {
  return value.length > 22 ? `${value.slice(0, 21)}…` : value;
}

function formatAxis(amountMinor: number, currency: string, locale: string) {
  const numberLocale = locale === "en" ? "en-GB" : "fr-FR";
  return new Intl.NumberFormat(numberLocale, { style: "currency", currency, maximumFractionDigits: 0 }).format(amountMinor / 100);
}

function floorAtZero(value: number) {
  return Math.min(0, value);
}

function ceilAtZero(value: number) {
  return Math.max(0, value);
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
          <p key={name} className="flex items-center gap-2 text-muted-foreground">
            <span className="size-2.5 rounded-sm" style={{ backgroundColor: item.color }} />
            <span>
              {name} {format(Number(item.value ?? 0))}
            </span>
          </p>
        );
      })}
    </div>
  );
}
