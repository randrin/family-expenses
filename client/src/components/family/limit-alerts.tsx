"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import type { LimitStatus, LimitView } from "@/api/limits";
import { useCategories } from "@/hooks/use-categories";
import { useCurrentFamily } from "@/hooks/use-family";
import { useLimits } from "@/hooks/use-limits";
import { useNotify } from "@/hooks/use-notify";
import { useLocale, useTranslator } from "@/i18n/provider";
import { cn } from "@/lib/utils";

export function LimitAlerts() {
  const pathname = usePathname();
  const onFamily = pathname.startsWith("/family");
  const { data: session, status } = useSession();
  const [period, setPeriod] = useState<{ year: number; month: number } | null>(null);
  const limits = useLimits(onFamily ? (period?.year ?? null) : null, onFamily ? (period?.month ?? null) : null);
  const categories = useCategories();
  const family = useCurrentFamily();
  const t = useTranslator();
  const { locale } = useLocale();
  const notify = useNotify();
  const seen = useRef<Map<string, LimitStatus> | null>(null);
  const ready = status === "authenticated" && Boolean(session?.familyId);

  useEffect(() => {
    const now = new Date();
    setPeriod({ year: now.getFullYear(), month: now.getMonth() + 1 });
  }, []);

  const items = (limits.data?.items ?? []).filter((item) => item.status !== "ok");
  const categoryById = new Map((categories.data ?? []).map((category) => [category.id, category]));

  useEffect(() => {
    const rows = limits.data?.items;
    if (!rows || categories.isPending) return;
    const names = new Map((categories.data ?? []).map((category) => [category.id, category.name]));
    const next = new Map(rows.map((item) => [item.id, item.status]));
    if (seen.current) {
      for (const item of rows) {
        const before = seen.current.get(item.id);
        if (before === item.status || item.status === "ok" || before === "over") continue;
        if (before === "near" && item.status !== "over") continue;
        const values = {
          name: names.get(item.categoryId) ?? item.categoryId,
          percent: item.usedPercent,
          period: t(item.period === "month" ? "limits.periodMonthName" : "limits.periodYearName"),
        };
        if (item.status === "over") notify.alert("limits.alertOver", values);
        else notify.warning("limits.alertNear", values);
      }
    }
    seen.current = next;
  }, [limits.data, categories.data, categories.isPending, notify, t]);

  if (!onFamily || !ready || items.length === 0) return null;
  const over = items.some((item) => item.status === "over");
  const currency = family.data?.currency ?? "EUR";

  return (
    <section
      role="status"
      className={cn(
        "mx-6 mt-6 flex flex-col gap-3 rounded-md border px-4 py-3",
        over ? "border-destructive/40 bg-destructive/10" : "border-amber-500/50 bg-amber-500/10",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">{over ? t("limits.bannerOver") : t("limits.bannerNear")}</p>
        <Link href="/family/limits" className="text-sm underline-offset-4 hover:underline">
          {t("limits.open")}
        </Link>
      </div>
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <AlertRow key={item.id} item={item} name={categoryById.get(item.categoryId)?.name ?? item.categoryId} currency={currency} locale={locale} />
        ))}
      </ul>
    </section>
  );
}

function AlertRow({ item, name, currency, locale }: { item: LimitView; name: string; currency: string; locale: string }) {
  const t = useTranslator();
  return (
    <li className="flex flex-col gap-1">
      <p className="text-sm">
        {t(item.status === "over" ? "limits.alertOver" : "limits.alertNear", {
          name,
          percent: item.usedPercent,
          period: t(item.period === "month" ? "limits.periodMonthName" : "limits.periodYearName"),
        })}
      </p>
      <p className="text-xs tabular-nums text-muted-foreground">
        {t("limits.spent", {
          spent: formatMinor(item.spentMinor, currency, locale),
          limit: formatMinor(item.amountMinor, currency, locale),
        })}
      </p>
      <LimitMeter name={name} usedPercent={item.usedPercent} status={item.status} />
    </li>
  );
}

export function LimitMeter({ name, usedPercent, status }: { name: string; usedPercent: number; status: LimitView["status"] }) {
  const t = useTranslator();
  return (
    <div className="flex flex-col gap-1">
      <div
        role="meter"
        aria-label={t("limits.progress", { name })}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(usedPercent, 100)}
        className="h-2 overflow-hidden rounded-full bg-muted"
      >
        <div className={cn("h-full rounded-full", barClass(status))} style={{ width: `${Math.min(usedPercent, 100)}%` }} />
      </div>
      <p className="text-xs tabular-nums text-muted-foreground">{t("limits.percent", { percent: usedPercent })}</p>
    </div>
  );
}

function barClass(status: LimitView["status"]) {
  if (status === "over") return "bg-destructive";
  if (status === "near") return "bg-amber-500";
  return "bg-primary";
}

function formatMinor(amount: number, currency: string, locale: string) {
  const numberLocale = locale === "en" ? "en-GB" : "fr-FR";
  return new Intl.NumberFormat(numberLocale, { style: "currency", currency }).format(amount / 100);
}
