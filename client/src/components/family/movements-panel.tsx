"use client";

import { enUS, fr as frLocale } from "date-fns/locale";
import { CalendarIcon, Plus } from "lucide-react";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import type { ExpenseView } from "@/api/expenses";
import type { CategoryView } from "@/api/categories";
import type { MemberView } from "@/api/members";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { useCategories } from "@/hooks/use-categories";
import { useCurrentFamily } from "@/hooks/use-family";
import { useExpenses, useRecordExpense, useVoidExpense } from "@/hooks/use-expenses";
import { useMembers } from "@/hooks/use-members";
import { useLocale, useTranslator } from "@/i18n/provider";
import { zodFieldErrors } from "@/lib/form-errors";
import { amountToMinor } from "@/lib/money";
import { movementSchema } from "@/schemas/expenses.schema";
import { useUiStore } from "@/stores/ui.store";

const selectClassName = "h-9 w-full rounded-md border border-input bg-background px-3";

export function MovementsPanel() {
  const t = useTranslator();
  const { locale } = useLocale();
  const { data: session } = useSession();
  const family = useCurrentFamily();
  const categories = useCategories();
  const members = useMembers();
  const year = useUiStore((state) => state.ledgerYear);
  const month = useUiStore((state) => state.ledgerMonth);
  const setLedgerYear = useUiStore((state) => state.setLedgerYear);
  const setLedgerMonth = useUiStore((state) => state.setLedgerMonth);
  const categoryId = useUiStore((state) => state.movementCategoryId);
  const setCategoryId = useUiStore((state) => state.setMovementCategoryId);
  const assignee = useUiStore((state) => state.movementAssignee);
  const setAssignee = useUiStore((state) => state.setMovementAssignee);
  const status = useUiStore((state) => state.movementStatus);
  const setStatus = useUiStore((state) => state.setMovementStatus);
  const note = useUiStore((state) => state.movementNote);
  const setNote = useUiStore((state) => state.setMovementNote);
  const [formOpen, setFormOpen] = useState(false);
  const [voiding, setVoiding] = useState<ExpenseView | null>(null);
  const voidMovement = useVoidExpense();

  useEffect(() => {
    const today = new Date();
    if (year === null) setLedgerYear(today.getFullYear());
    if (month === null) setLedgerMonth(today.getMonth() + 1);
  }, [year, month, setLedgerYear, setLedgerMonth]);

  const filters =
    year !== null && month !== null
      ? {
          year,
          month,
          ...(categoryId ? { categoryId } : {}),
          ...(assignee ? { assignee } : {}),
          ...(status === "all" ? {} : { status }),
        }
      : null;
  const expenses = useExpenses(filters);
  const currency = family.data?.currency || "EUR";
  const pending = year === null || month === null || family.isPending || categories.isPending || members.isPending || expenses.isPending;
  const failed = family.isError || categories.isError || members.isError || expenses.isError;
  const needle = note.trim().toLocaleLowerCase(locale);
  const rows = (expenses.data ?? []).filter((row) => !needle || (row.note ?? "").toLocaleLowerCase(locale).includes(needle));
  const categoryById = new Map((categories.data ?? []).map((category) => [category.id, category]));
  const memberById = new Map((members.data?.members ?? []).map((member) => [member.userId, member]));

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">{t("nav.movements")}</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">{t("movements.lead")}</p>
        </div>
        <Button type="button" onClick={() => setFormOpen(true)}>
          <Plus />
          {t("movements.add")}
        </Button>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        {year !== null && month !== null ? (
          <PeriodPicker
            year={year}
            month={month}
            locale={locale}
            label={t("grid.month")}
            onChange={(nextYear, nextMonth) => {
              setLedgerYear(nextYear);
              setLedgerMonth(nextMonth);
            }}
          />
        ) : null}
        <label className="flex min-w-40 flex-col gap-1 text-sm">
          {t("movements.category")}
          <select className={selectClassName} value={categoryId ?? ""} onChange={(event) => setCategoryId(event.target.value || null)}>
            <option value="">{t("movements.filterCategory")}</option>
            {(categories.data ?? []).map((category) => (
              <option key={category.id} value={category.id}>
                {categoryLabel(category, categoryById)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-40 flex-col gap-1 text-sm">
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
        <label className="flex min-w-36 flex-col gap-1 text-sm">
          {t("movements.status")}
          <select className={selectClassName} value={status} onChange={(event) => setStatus(event.target.value as "posted" | "void" | "all")}>
            <option value="posted">{t("movements.posted")}</option>
            <option value="void">{t("movements.void")}</option>
            <option value="all">{t("movements.all")}</option>
          </select>
        </label>
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-sm">
          {t("movements.note")}
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={t("movements.searchNote")}
            className="h-9 rounded-md border border-input bg-background px-3"
          />
        </label>
      </div>

      {pending ? <p className="text-sm text-muted-foreground">{t("family.loading")}</p> : null}
      {failed ? <p className="text-sm text-destructive">{t("movements.loadError")}</p> : null}
      {!pending && !failed && rows.length === 0 ? <p className="text-sm text-muted-foreground">{t("movements.empty")}</p> : null}
      {!pending && !failed && rows.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="h-10 pr-4 font-medium">{t("movements.date")}</th>
                <th className="h-10 pr-4 font-medium">{t("movements.category")}</th>
                <th className="h-10 pr-4 font-medium">{t("movements.direction")}</th>
                <th className="h-10 pr-4 font-medium">{t("movements.assignee")}</th>
                <th className="h-10 pr-4 font-medium">{t("movements.amount")}</th>
                <th className="h-10 pr-4 font-medium">{t("movements.note")}</th>
                <th className="h-10 pr-4 font-medium">{t("movements.status")}</th>
                <th className="h-10 font-medium">{t("members.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const category = categoryById.get(row.categoryId);
                const member = row.assigneeUserId ? memberById.get(row.assigneeUserId) : null;
                const canVoid = row.status === "posted" && (row.authorUserId === session?.user?.id || session?.role === "owner");
                return (
                  <tr key={row.id} className="border-b">
                    <td className="py-3 pr-4">{row.spentOn}</td>
                    <td className="py-3 pr-4">{category ? categoryLabel(category, categoryById) : row.categoryId}</td>
                    <td className="py-3 pr-4">{category ? t(category.direction === "in" ? "categories.in" : "categories.out") : ""}</td>
                    <td className="py-3 pr-4">{row.assigneeUserId ? (member ? personName(member) : t("movements.formerMember")) : t("grid.general")}</td>
                    <td className={row.status === "void" ? "py-3 pr-4 text-muted-foreground line-through" : "py-3 pr-4"}>{formatMinor(row.amountMinor, row.currency || currency, locale)}</td>
                    <td className="max-w-64 py-3 pr-4 text-muted-foreground">
                      {row.recurrenceId ? <span className="mr-2 rounded bg-muted px-1.5 py-0.5 text-xs text-foreground">{t("recurrences.badge")}</span> : null}
                      {row.note}
                    </td>
                    <td className="py-3 pr-4">{t(row.status === "void" ? "movements.void" : "movements.posted")}</td>
                    <td className="py-3">
                      {canVoid ? (
                        <Button type="button" variant="ghost" size="sm" onClick={() => setVoiding(row)}>
                          {t("movements.voidAction")}
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      <MovementForm
        open={formOpen}
        currency={currency}
        categories={categories.data ?? []}
        members={members.data?.members ?? []}
        defaultAssignee={session?.user?.id ?? "general"}
        onOpenChange={setFormOpen}
      />

      <Dialog open={voiding !== null} onOpenChange={(open) => { if (!open) setVoiding(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("movements.voidTitle")}</DialogTitle>
            <DialogDescription>{t("movements.voidBody")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setVoiding(null)}>
              {t("categories.cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={voidMovement.isPending || !voiding}
              onClick={() => {
                if (!voiding) return;
                voidMovement.mutate(voiding.id, { onSuccess: () => setVoiding(null) });
              }}
            >
              {t("movements.voidAction")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function MovementForm({
  open,
  currency,
  categories,
  members,
  defaultAssignee,
  onOpenChange,
}: {
  open: boolean;
  currency: string;
  categories: CategoryView[];
  members: MemberView[];
  defaultAssignee: string;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslator();
  const record = useRecordExpense();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const categoryById = new Map(categories.map((category) => [category.id, category]));

  async function onSubmit(formData: FormData) {
    const parsed = movementSchema.safeParse({
      amount: formData.get("amount"),
      spentOn: formData.get("spentOn"),
      categoryId: formData.get("categoryId"),
      assignee: formData.get("assignee"),
      note: formData.get("note") ?? "",
    });
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }
    const amountMinor = amountToMinor(parsed.data.amount);
    if (amountMinor === null || amountMinor <= 0) {
      setErrors({ amount: "validation.movementAmount" });
      return;
    }
    setErrors({});
    record.mutate(
      {
        categoryId: parsed.data.categoryId,
        amountMinor,
        spentOn: parsed.data.spentOn,
        assigneeUserId: parsed.data.assignee === "general" ? null : parsed.data.assignee,
        note: parsed.data.note,
      },
      { onSuccess: () => onOpenChange(false) },
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex flex-col">
        <SheetHeader>
          <SheetTitle>{t("movements.add")}</SheetTitle>
          <SheetDescription>{t("movements.directionHint")}</SheetDescription>
        </SheetHeader>
        <form key={defaultAssignee} action={onSubmit} className="flex flex-1 flex-col gap-3 px-4">
          <Field label={`${t("movements.amount")} (${currency})`} name="amount" inputMode="decimal" required error={errors.amount ? t(errors.amount) : undefined} />
          <Field label={t("movements.date")} name="spentOn" type="date" required error={errors.spentOn ? t(errors.spentOn) : undefined} />
          <label className="flex flex-col gap-1 text-sm">
            {t("movements.category")}
            <select name="categoryId" defaultValue="" required className={selectClassName}>
              <option value="">{t("movements.chooseCategory")}</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {categoryLabel(category, categoryById)} · {t(category.direction === "in" ? "categories.in" : "categories.out")}
                </option>
              ))}
            </select>
            {errors.categoryId ? <span className="text-destructive">{t(errors.categoryId)}</span> : null}
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("movements.assignee")}
            <select name="assignee" defaultValue={defaultAssignee} required className={selectClassName}>
              <option value="general">{t("grid.general")}</option>
              {members.map((member) => (
                <option key={member.userId} value={member.userId}>
                  {personName(member)}
                </option>
              ))}
            </select>
            {errors.assignee ? <span className="text-destructive">{t(errors.assignee)}</span> : null}
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("movements.note")}
            <Textarea name="note" maxLength={500} placeholder={t("movements.notePlaceholder")} />
            {errors.note ? <span className="text-destructive">{t(errors.note)}</span> : null}
          </label>
          <Button type="submit" disabled={record.isPending} className="self-start">
            {record.isPending ? t("movements.saving") : t("movements.add")}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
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
      <PopoverContent className="w-auto p-0" align="start">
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

function categoryLabel(category: CategoryView, byId: Map<string, CategoryView>) {
  const parent = category.parentId ? byId.get(category.parentId) : undefined;
  return parent ? `${parent.name} · ${category.name}` : category.name;
}

function personName(member: Pick<MemberView, "firstName" | "lastName" | "displayName">) {
  const named = [member.lastName, member.firstName].map((part) => part.trim()).filter(Boolean).join(" ");
  return named || member.displayName;
}

function formatMinor(amount: number, currency: string, locale: string) {
  const numberLocale = locale === "en" ? "en-GB" : "fr-FR";
  return new Intl.NumberFormat(numberLocale, { style: "currency", currency }).format(amount / 100);
}
