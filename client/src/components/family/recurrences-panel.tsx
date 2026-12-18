"use client";

import { useSession } from "next-auth/react";
import { useState } from "react";
import type { CategoryView } from "@/api/categories";
import type { MemberView } from "@/api/members";
import type { RecurrenceView } from "@/api/recurrences";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { useCategories } from "@/hooks/use-categories";
import { useCurrentFamily } from "@/hooks/use-family";
import { useMembers } from "@/hooks/use-members";
import { useCreateRecurrence, useDeleteRecurrence, useGenerateRecurrences, useRecurrences } from "@/hooks/use-recurrences";
import { useLocale, useTranslator } from "@/i18n/provider";
import { zodFieldErrors } from "@/lib/form-errors";
import { amountToMinor } from "@/lib/money";
import { recurrenceSchema } from "@/schemas/recurrence.schema";
import { useUiStore } from "@/stores/ui.store";

const selectClassName = "h-9 w-full rounded-md border border-input bg-background px-3";

export function RecurrencesPanel() {
  const t = useTranslator();
  const { locale } = useLocale();
  const { data: session } = useSession();
  const family = useCurrentFamily();
  const categories = useCategories();
  const members = useMembers();
  const recurrences = useRecurrences();
  const generate = useGenerateRecurrences();
  const year = useUiStore((state) => state.ledgerYear);
  const month = useUiStore((state) => state.ledgerMonth);
  const owner = session?.role === "owner";
  const currency = family.data?.currency ?? "EUR";
  const [removing, setRemoving] = useState<RecurrenceView | null>(null);
  const remove = useDeleteRecurrence();
  const categoryById = new Map((categories.data ?? []).map((category) => [category.id, category]));
  const memberById = new Map((members.data?.members ?? []).map((member) => [member.userId, member]));
  const pending = categories.isPending || members.isPending || recurrences.isPending;
  const failed = categories.isError || members.isError || recurrences.isError;

  return (
    <section className="flex flex-col gap-4 border-t pt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{t("recurrences.title")}</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t("recurrences.lead")}</p>
        </div>
        <Button
          type="button"
          disabled={year === null || month === null || generate.isPending}
          onClick={() => {
            if (year === null || month === null) return;
            generate.mutate({ year, month });
          }}
        >
          {generate.isPending ? t("movements.saving") : t("recurrences.generate")}
        </Button>
      </div>

      {owner && year !== null && month !== null && categories.data && members.data ? (
        <RecurrenceForm
          key={`${year}-${month}`}
          currency={currency}
          categories={categories.data}
          members={members.data.members}
          defaultAssignee={session?.user?.id ?? "general"}
          defaultMonth={`${year}-${String(month).padStart(2, "0")}`}
        />
      ) : null}

      {pending ? <p className="text-sm text-muted-foreground">{t("grid.loading")}</p> : null}
      {failed ? <p className="text-sm text-destructive">{t("recurrences.loadError")}</p> : null}
      {!pending && !failed && recurrences.data ? (
        recurrences.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("recurrences.empty")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="h-10 pr-4 font-medium">{t("movements.category")}</th>
                  <th className="h-10 pr-4 font-medium">{t("movements.assignee")}</th>
                  <th className="h-10 pr-4 font-medium">{t("movements.amount")}</th>
                  <th className="h-10 pr-4 font-medium">{t("recurrences.day")}</th>
                  <th className="h-10 pr-4 font-medium">{t("recurrences.from")}</th>
                  <th className="h-10 pr-4 font-medium">{t("recurrences.to")}</th>
                  {owner ? <th className="h-10 font-medium">{t("members.actions")}</th> : null}
                </tr>
              </thead>
              <tbody>
                {recurrences.data.map((row) => {
                  const category = categoryById.get(row.categoryId);
                  const member = row.assigneeUserId ? memberById.get(row.assigneeUserId) : null;
                  return (
                    <tr key={row.id} className="border-b">
                      <td className="py-3 pr-4">{category ? categoryLabel(category, categoryById) : row.categoryId}</td>
                      <td className="py-3 pr-4">{row.assigneeUserId ? (member ? personName(member) : t("movements.formerMember")) : t("grid.general")}</td>
                      <td className="py-3 pr-4 tabular-nums">{formatMinor(row.amountMinor, currency, locale)}</td>
                      <td className="py-3 pr-4 tabular-nums">{row.day}</td>
                      <td className="py-3 pr-4 tabular-nums">{row.startOn.slice(0, 7)}</td>
                      <td className="py-3 pr-4 tabular-nums">{row.endOn.slice(0, 7)}</td>
                      {owner ? (
                        <td className="py-3">
                          <Button type="button" variant="ghost" size="sm" onClick={() => setRemoving(row)}>
                            {t("recurrences.delete")}
                          </Button>
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      ) : null}

      <Dialog open={removing !== null} onOpenChange={(open) => (open ? null : setRemoving(null))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("recurrences.confirmTitle")}</DialogTitle>
            <DialogDescription>{t("recurrences.confirm")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRemoving(null)}>
              {t("categories.cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={remove.isPending || !removing}
              onClick={() => {
                if (!removing) return;
                remove.mutate(removing.id, { onSuccess: () => setRemoving(null) });
              }}
            >
              {t("recurrences.confirmAction")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function RecurrenceForm({
  currency,
  categories,
  members,
  defaultAssignee,
  defaultMonth,
}: {
  currency: string;
  categories: CategoryView[];
  members: MemberView[];
  defaultAssignee: string;
  defaultMonth: string;
}) {
  const t = useTranslator();
  const create = useCreateRecurrence();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formKey, setFormKey] = useState(0);
  const categoryById = new Map(categories.map((category) => [category.id, category]));

  function onSubmit(formData: FormData) {
    const parsed = recurrenceSchema.safeParse({
      categoryId: formData.get("categoryId"),
      amount: formData.get("amount"),
      assignee: formData.get("assignee"),
      day: formData.get("day"),
      startMonth: formData.get("startMonth"),
      endMonth: formData.get("endMonth"),
    });
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }
    const day = Number(parsed.data.day);
    if (day < 1 || day > 31) {
      setErrors({ day: "validation.day" });
      return;
    }
    if (parsed.data.endMonth < parsed.data.startMonth) {
      setErrors({ endMonth: "validation.monthRange" });
      return;
    }
    const amountMinor = amountToMinor(parsed.data.amount);
    if (amountMinor === null || amountMinor <= 0) {
      setErrors({ amount: "validation.movementAmount" });
      return;
    }
    setErrors({});
    create.mutate(
      {
        categoryId: parsed.data.categoryId,
        amountMinor,
        assigneeUserId: parsed.data.assignee === "general" ? null : parsed.data.assignee,
        day,
        startMonth: parsed.data.startMonth,
        endMonth: parsed.data.endMonth,
      },
      {
        onSuccess: () => {
          setFormKey((value) => value + 1);
          setErrors({});
        },
      },
    );
  }

  return (
    <form key={formKey} action={onSubmit} className="grid gap-3 rounded-lg border border-border p-4 md:grid-cols-2 xl:grid-cols-3">
      <label className="flex flex-col gap-1 text-sm">
        {t("movements.category")}
        <select name="categoryId" defaultValue="" required className={selectClassName}>
          <option value="">{t("movements.chooseCategory")}</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {categoryLabel(category, categoryById)}
            </option>
          ))}
        </select>
        {errors.categoryId ? <span className="text-destructive">{t(errors.categoryId)}</span> : null}
      </label>
      <Field label={`${t("movements.amount")} (${currency})`} name="amount" inputMode="decimal" required error={errors.amount ? t(errors.amount) : undefined} />
      <label className="flex flex-col gap-1 text-sm">
        {t("movements.assignee")}
        <select name="assignee" defaultValue={defaultAssignee} className={selectClassName}>
          <option value="general">{t("grid.general")}</option>
          {members.map((member) => (
            <option key={member.userId} value={member.userId}>
              {personName(member)}
            </option>
          ))}
        </select>
        {errors.assignee ? <span className="text-destructive">{t(errors.assignee)}</span> : null}
      </label>
      <Field label={t("recurrences.day")} name="day" inputMode="numeric" defaultValue="1" required error={errors.day ? t(errors.day) : undefined} />
      <Field label={t("recurrences.from")} name="startMonth" type="month" defaultValue={defaultMonth} required error={errors.startMonth ? t(errors.startMonth) : undefined} />
      <Field label={t("recurrences.to")} name="endMonth" type="month" defaultValue={defaultMonth} required error={errors.endMonth ? t(errors.endMonth) : undefined} />
      <div className="md:col-span-2 xl:col-span-3">
        <Button type="submit" disabled={create.isPending}>
          {create.isPending ? t("movements.saving") : t("recurrences.add")}
        </Button>
      </div>
    </form>
  );
}

function categoryLabel(category: CategoryView, byId: Map<string, CategoryView>) {
  const parent = category.parentId ? byId.get(category.parentId) : null;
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
