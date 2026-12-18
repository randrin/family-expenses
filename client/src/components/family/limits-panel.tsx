"use client";

import { ChevronLeft, ChevronRight, Pencil, Trash2 } from "lucide-react";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import type { CategoryView } from "@/api/categories";
import type { LimitView } from "@/api/limits";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { useCategories } from "@/hooks/use-categories";
import { useCurrentFamily } from "@/hooks/use-family";
import { LimitMeter } from "@/components/family/limit-alerts";
import { useCreateLimit, useDeleteLimit, useLimits, useUpdateLimit } from "@/hooks/use-limits";
import { useLocale, useTranslator } from "@/i18n/provider";
import { zodFieldErrors } from "@/lib/form-errors";
import { amountToMinor, minorToInput } from "@/lib/money";
import { limitSchema, limitUpdateSchema } from "@/schemas/limit.schema";
import { cn } from "@/lib/utils";

const selectClassName = "h-9 w-full rounded-md border border-input bg-background px-3";

export function LimitsPanel() {
  const t = useTranslator();
  const { locale } = useLocale();
  const { data: session } = useSession();
  const family = useCurrentFamily();
  const categories = useCategories();
  const [period, setPeriod] = useState<{ year: number; month: number } | null>(null);
  const limits = useLimits(period?.year ?? null, period?.month ?? null);
  const [editing, setEditing] = useState<LimitView | null>(null);
  const [removing, setRemoving] = useState<LimitView | null>(null);
  const owner = session?.role === "owner";
  const currency = family.data?.currency ?? "EUR";

  useEffect(() => {
    const now = new Date();
    setPeriod({ year: now.getFullYear(), month: now.getMonth() + 1 });
  }, []);

  const outflows = (categories.data ?? []).filter((category) => category.direction === "out");
  const categoryById = new Map((categories.data ?? []).map((category) => [category.id, category]));
  const pending = period === null || categories.isPending || limits.isPending;
  const failed = categories.isError || limits.isError;
  const label = period ? periodLabel(period.year, period.month, locale) : "—";

  return (
    <section className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t("limits.title")}</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t("limits.lead")}</p>
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t("limits.previous")}
            disabled={period === null || (period.year === 2000 && period.month === 1)}
            onClick={() => period && setPeriod(shiftMonth(period.year, period.month, -1))}
          >
            <ChevronLeft />
          </Button>
          <span className="min-w-32 text-center text-sm font-medium capitalize">{label}</span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t("limits.next")}
            disabled={period === null || (period.year === 2100 && period.month === 12)}
            onClick={() => period && setPeriod(shiftMonth(period.year, period.month, 1))}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>

      {owner && categories.data ? (
        outflows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("limits.noOutflow")}</p>
        ) : (
          <LimitForm currency={currency} categories={outflows} categoryById={categoryById} />
        )
      ) : null}

      {pending ? <p className="text-sm text-muted-foreground">{t("grid.loading")}</p> : null}
      {failed ? <p className="text-sm text-destructive">{t("limits.loadError")}</p> : null}
      {!pending && !failed && limits.data ? (
        limits.data.items.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("limits.empty")}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {limits.data.items.map((item) => {
              const category = categoryById.get(item.categoryId);
              const name = category ? categoryLabel(category, categoryById) : item.categoryId;
              return (
                <li key={item.id} className="flex flex-col gap-3 rounded-md border px-4 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">{name}</p>
                      <p className="text-sm text-muted-foreground">{t(item.period === "month" ? "limits.periodMonth" : "limits.periodYear")}</p>
                    </div>
                    <p className="text-sm tabular-nums">
                      {t("limits.spent", {
                        spent: formatMinor(item.spentMinor, currency, locale),
                        limit: formatMinor(item.amountMinor, currency, locale),
                      })}
                    </p>
                  </div>
                  <LimitMeter name={name} usedPercent={item.usedPercent} status={item.status} />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className={cn("text-sm", statusClass(item.status))}>
                      {item.status === "over"
                        ? t("limits.overBy", { amount: formatMinor(item.spentMinor - item.amountMinor, currency, locale) })
                        : t("limits.remaining", { amount: formatMinor(item.amountMinor - item.spentMinor, currency, locale) })}
                      {" · "}
                      {t(statusKey(item.status))}
                      {" · "}
                      {t("limits.alertShare", { percent: item.alertPercent })}
                    </p>
                    {owner ? (
                      <div className="flex gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => setEditing(item)}>
                          <Pencil />
                          {t("limits.edit")}
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => setRemoving(item)}>
                          <Trash2 />
                          {t("limits.remove")}
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )
      ) : null}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="gap-0 p-0 sm:max-w-md">
          <DialogHeader className="border-b px-6 py-5 pr-12">
            <DialogTitle>{t("limits.editTitle")}</DialogTitle>
            <DialogDescription>{t("limits.editLead")}</DialogDescription>
          </DialogHeader>
          {editing ? (
            <EditLimitForm
              key={editing.id}
              currency={currency}
              limit={editing}
              locale={locale}
              onDone={() => setEditing(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
        <DialogContent className="gap-0 p-0 sm:max-w-md">
          <DialogHeader className="border-b px-6 py-5 pr-12">
            <DialogTitle>{t("limits.removeTitle")}</DialogTitle>
            <DialogDescription>{t("limits.removeLead")}</DialogDescription>
          </DialogHeader>
          {removing ? <RemoveLimit limit={removing} onDone={() => setRemoving(null)} /> : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function LimitForm({
  currency,
  categories,
  categoryById,
}: {
  currency: string;
  categories: CategoryView[];
  categoryById: Map<string, CategoryView>;
}) {
  const t = useTranslator();
  const create = useCreateLimit();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formKey, setFormKey] = useState(0);

  function onSubmit(formData: FormData) {
    const parsed = limitSchema.safeParse({
      categoryId: formData.get("categoryId"),
      period: formData.get("period"),
      amount: formData.get("amount"),
      alertPercent: formData.get("alertPercent"),
    });
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }
    const amountMinor = amountToMinor(parsed.data.amount);
    const alertPercent = Number(parsed.data.alertPercent);
    if (amountMinor === null || amountMinor <= 0) {
      setErrors({ amount: "validation.movementAmount" });
      return;
    }
    if (alertPercent < 1 || alertPercent > 100) {
      setErrors({ alertPercent: "validation.alertPercent" });
      return;
    }
    setErrors({});
    create.mutate(
      {
        categoryId: parsed.data.categoryId,
        period: parsed.data.period,
        amountMinor,
        alertPercent,
      },
      { onSuccess: () => setFormKey((value) => value + 1) },
    );
  }

  return (
    <form key={formKey} action={onSubmit} className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      <label className="flex flex-col gap-1 text-sm">
        {t("limits.category")}
        <select name="categoryId" required defaultValue="" className={selectClassName}>
          <option value="" disabled>
            {t("movements.chooseCategory")}
          </option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {categoryLabel(category, categoryById)}
            </option>
          ))}
        </select>
        {errors.categoryId ? <span className="text-destructive">{t(errors.categoryId)}</span> : null}
      </label>
      <label className="flex flex-col gap-1 text-sm">
        {t("limits.period")}
        <select name="period" defaultValue="month" className={selectClassName}>
          <option value="month">{t("limits.periodMonth")}</option>
          <option value="year">{t("limits.periodYear")}</option>
        </select>
        {errors.period ? <span className="text-destructive">{t(errors.period)}</span> : null}
      </label>
      <Field
        label={`${t("limits.amount")} (${currency})`}
        name="amount"
        inputMode="decimal"
        required
        error={errors.amount ? t(errors.amount) : undefined}
      />
      <Field label={t("limits.alertAt")} name="alertPercent" inputMode="numeric" defaultValue="80" required error={errors.alertPercent ? t(errors.alertPercent) : undefined} />
      <div className="md:col-span-2 xl:col-span-4">
        <Button type="submit" disabled={create.isPending}>
          {create.isPending ? t("family.saving") : t("limits.add")}
        </Button>
      </div>
    </form>
  );
}

function EditLimitForm({
  currency,
  limit,
  locale,
  onDone,
}: {
  currency: string;
  limit: LimitView;
  locale: string;
  onDone: () => void;
}) {
  const t = useTranslator();
  const update = useUpdateLimit();
  const [errors, setErrors] = useState<Record<string, string>>({});

  function onSubmit(formData: FormData) {
    const parsed = limitUpdateSchema.safeParse({
      amount: formData.get("amount"),
      alertPercent: formData.get("alertPercent"),
    });
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }
    const amountMinor = amountToMinor(parsed.data.amount);
    const alertPercent = Number(parsed.data.alertPercent);
    if (amountMinor === null || amountMinor <= 0) {
      setErrors({ amount: "validation.movementAmount" });
      return;
    }
    if (alertPercent < 1 || alertPercent > 100) {
      setErrors({ alertPercent: "validation.alertPercent" });
      return;
    }
    setErrors({});
    update.mutate({ id: limit.id, input: { amountMinor, alertPercent } }, { onSuccess: onDone });
  }

  return (
    <form action={onSubmit} className="flex flex-col gap-3 px-6 py-5">
      <Field
        label={`${t("limits.amount")} (${currency})`}
        name="amount"
        inputMode="decimal"
        required
        defaultValue={minorToInput(limit.amountMinor, locale)}
        error={errors.amount ? t(errors.amount) : undefined}
      />
      <Field
        label={t("limits.alertAt")}
        name="alertPercent"
        inputMode="numeric"
        required
        defaultValue={String(limit.alertPercent)}
        error={errors.alertPercent ? t(errors.alertPercent) : undefined}
      />
      <div className="flex justify-end gap-2 border-t pt-4">
        <Button type="button" variant="outline" onClick={onDone}>
          {t("categories.cancel")}
        </Button>
        <Button type="submit" disabled={update.isPending}>
          {update.isPending ? t("family.saving") : t("limits.edit")}
        </Button>
      </div>
    </form>
  );
}

function RemoveLimit({ limit, onDone }: { limit: LimitView; onDone: () => void }) {
  const t = useTranslator();
  const remove = useDeleteLimit();

  return (
    <div className="flex justify-end gap-2 px-6 py-5">
      <Button type="button" variant="outline" onClick={onDone}>
        {t("categories.cancel")}
      </Button>
      <Button
        type="button"
        variant="destructive"
        disabled={remove.isPending}
        onClick={() => remove.mutate(limit.id, { onSuccess: onDone })}
      >
        {remove.isPending ? t("family.saving") : t("limits.remove")}
      </Button>
    </div>
  );
}

function categoryLabel(category: CategoryView, byId: Map<string, CategoryView>) {
  const parent = category.parentId ? byId.get(category.parentId) : null;
  return parent ? `${parent.name} · ${category.name}` : category.name;
}

function periodLabel(year: number, month: number, locale: string) {
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "fr-FR", { month: "long", year: "numeric" }).format(new Date(year, month - 1, 1));
}

function shiftMonth(year: number, month: number, delta: number) {
  const index = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(index / 12);
  return { year: nextYear, month: index - nextYear * 12 + 1 };
}

function statusKey(status: LimitView["status"]) {
  if (status === "over") return "limits.statusOver";
  if (status === "near") return "limits.statusNear";
  return "limits.statusOk";
}

function statusClass(status: LimitView["status"]) {
  if (status === "over") return "text-destructive";
  if (status === "near") return "text-amber-700 dark:text-amber-400";
  return "text-muted-foreground";
}

function formatMinor(amount: number, currency: string, locale: string) {
  const numberLocale = locale === "en" ? "en-GB" : "fr-FR";
  return new Intl.NumberFormat(numberLocale, { style: "currency", currency }).format(amount / 100);
}
