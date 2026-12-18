"use client";

import { Check } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { ExpenseInput } from "@/api/expenses";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocale, useTranslator } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/translate";
import { amountToMinor, localToday, minorToInput, monthStart } from "@/lib/money";
import { cellAmountSchema } from "@/schemas/expenses.schema";

export function AmountCell({
  amountMinor,
  formatted,
  editing,
  year,
  monthIndex,
  categoryId,
  assigneeUserId,
  pending,
  onEdit,
  onCancel,
  onSave,
}: {
  amountMinor: number;
  formatted: string;
  editing: boolean;
  year: number;
  monthIndex: number;
  categoryId: string;
  assigneeUserId: string | null;
  pending: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSave: (input: ExpenseInput) => void;
}) {
  const t = useTranslator();
  if (!editing) {
    return (
      <td className="p-1 text-right">
        <button
          type="button"
          className="w-full rounded-sm px-2 py-1 text-right tabular-nums hover:bg-muted"
          aria-label={`${t("grid.editAmount")}, ${formatted}`}
          onClick={onEdit}
        >
          {formatted}
        </button>
      </td>
    );
  }

  return (
    <td className="p-1">
      <AmountEditor
        year={year}
        monthIndex={monthIndex}
        amountMinor={amountMinor}
        categoryId={categoryId}
        assigneeUserId={assigneeUserId}
        pending={pending}
        onCancel={onCancel}
        onSave={onSave}
      />
    </td>
  );
}

function AmountEditor({
  year,
  monthIndex,
  amountMinor,
  categoryId,
  assigneeUserId,
  pending,
  onCancel,
  onSave,
}: {
  year: number;
  monthIndex: number;
  amountMinor: number;
  categoryId: string;
  assigneeUserId: string | null;
  pending: boolean;
  onCancel: () => void;
  onSave: (input: ExpenseInput) => void;
}) {
  const t = useTranslator();
  const { locale } = useLocale();
  const [amount, setAmount] = useState(() => minorToInput(amountMinor, locale));
  const [error, setError] = useState<MessageKey | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = cellAmountSchema.safeParse({ amount });
    if (!parsed.success) {
      setError("validation.amount");
      return;
    }
    const spentOn = monthStart(year, monthIndex);
    if (spentOn > localToday()) {
      setError("validation.futureDate");
      return;
    }
    const amountMinor = amountToMinor(parsed.data.amount);
    if (amountMinor === null) {
      setError("validation.amount");
      return;
    }
    setError(null);
    onSave({ categoryId, assigneeUserId, amountMinor, spentOn });
  }

  return (
    <form className="flex flex-col items-end gap-1" onSubmit={submit}>
      <div className="flex items-center gap-1">
        <Input
          autoFocus
          inputMode="decimal"
          aria-label={t("grid.amount")}
          aria-invalid={error ? true : undefined}
          value={amount}
          onFocus={(event) => event.currentTarget.select()}
          className="h-8 w-24 px-2 text-right tabular-nums"
          onChange={(event) => setAmount(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") onCancel();
          }}
        />
        <Button type="submit" size="icon-xs" aria-label={t("grid.saveAmount")} disabled={pending}>
          <Check />
        </Button>
      </div>
      {error ? <span className="text-xs text-destructive">{t(error)}</span> : null}
    </form>
  );
}
