"use client";

import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import type { WorkbookPreview } from "@/api/transfers";
import type { MemberView } from "@/api/members";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { useMembers } from "@/hooks/use-members";
import { useCarryBalance, useDownloadYear, useImportWorkbook, usePreviewWorkbook } from "@/hooks/use-transfers";
import { useLocale, useTranslator } from "@/i18n/provider";

const selectClassName = "h-9 w-full rounded-md border border-input bg-background px-3";

export function DataPanel() {
  const t = useTranslator();
  const { locale } = useLocale();
  const { data: session } = useSession();
  const members = useMembers();
  const owner = session?.role === "owner";
  const [year, setYear] = useState<number | null>(null);
  const carry = useCarryBalance();
  const download = useDownloadYear();

  useEffect(() => {
    setYear((current) => current ?? new Date().getFullYear());
  }, []);

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-10">
      <h1 className="text-2xl font-semibold tracking-tight">{t("transfers.title")}</h1>
      {owner ? <ImportSection members={members.data?.members ?? []} /> : null}
      {owner ? (
        <section className="flex flex-col gap-3 border-t pt-8">
          <h2 className="text-lg font-semibold">{t("transfers.carryTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("transfers.carryLead")}</p>
          <div className="flex flex-wrap items-end gap-3">
            <Field
              label={t("transfers.year")}
              name="carryYear"
              type="number"
              min={2000}
              max={2100}
              value={year ?? ""}
              onChange={(event) => setYear(event.target.value ? Number(event.target.value) : null)}
            />
            <Button type="button" disabled={year === null || carry.isPending} onClick={() => year !== null && carry.mutate(year)}>
              {carry.isPending ? t("movements.saving") : t("transfers.carry")}
            </Button>
          </div>
        </section>
      ) : null}
      <section className="flex flex-col gap-3 border-t pt-8">
        <h2 className="text-lg font-semibold">{t("transfers.exportTitle")}</h2>
        <p className="text-sm text-muted-foreground">{t("transfers.exportLead")}</p>
        <div className="flex flex-wrap items-end gap-3">
          <Field
            label={t("transfers.year")}
            name="exportYear"
            type="number"
            min={2000}
            max={2100}
            value={year ?? ""}
            onChange={(event) => setYear(event.target.value ? Number(event.target.value) : null)}
          />
          <Button
            type="button"
            variant="outline"
            disabled={year === null || download.isPending}
            onClick={() => year !== null && download.mutate({ year, locale })}
          >
            {t("transfers.export")}
          </Button>
        </div>
      </section>
    </section>
  );
}

function ImportSection({ members }: { members: MemberView[] }) {
  const t = useTranslator();
  const preview = usePreviewWorkbook();
  const commit = useImportWorkbook();
  const [content, setContent] = useState<string | null>(null);
  const [summary, setSummary] = useState<WorkbookPreview | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});

  async function onFile(file: File | undefined) {
    setSummary(null);
    setMapping({});
    if (!file) {
      setContent(null);
      return;
    }
    const encoded = await readBase64(file);
    setContent(encoded);
    preview.mutate(encoded, {
      onSuccess: (result) => {
        setSummary(result);
        setMapping(Object.fromEntries(result.assignees.map((label) => [label, label.toLowerCase() === "general" ? "general" : ""])));
      },
    });
  }

  const ready = summary !== null && summary.assignees.every((label) => mapping[label]);

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold">{t("transfers.importTitle")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("transfers.importLead")}</p>
      </div>
      <label className="flex flex-col gap-1 text-sm">
        {t("transfers.file")}
        <input
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="text-sm"
          onChange={(event) => void onFile(event.target.files?.[0])}
        />
      </label>
      {preview.isPending ? <p className="text-sm text-muted-foreground">{t("grid.loading")}</p> : null}
      {summary ? (
        <div className="flex flex-col gap-4 rounded-lg border border-border p-4">
          <p className="text-sm text-muted-foreground">
            {t("transfers.movements", { count: summary.movements })}
            {" · "}
            {t("transfers.categories", { count: summary.categories.length })}
            {" · "}
            {t("transfers.refs", { count: summary.skippedRef })}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {summary.assignees.map((label) => (
              <label key={label} className="flex flex-col gap-1 text-sm">
                {t("transfers.assigneeFor", { name: label })}
                <select
                  className={selectClassName}
                  value={mapping[label] ?? ""}
                  onChange={(event) => setMapping((current) => ({ ...current, [label]: event.target.value }))}
                >
                  <option value="">{t("movements.chooseCategory")}</option>
                  <option value="general">{t("transfers.pot")}</option>
                  {members.map((member) => (
                    <option key={member.userId} value={member.userId}>
                      {personName(member)}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <Button
            type="button"
            className="self-start"
            disabled={!ready || !content || commit.isPending}
            onClick={() => {
              if (!content || !summary) return;
              commit.mutate({
                content,
                mapping: summary.assignees.map((label) => ({
                  label,
                  userId: mapping[label] === "general" ? null : (mapping[label] ?? null),
                })),
              });
            }}
          >
            {commit.isPending ? t("movements.saving") : t("transfers.import")}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

function personName(member: Pick<MemberView, "firstName" | "lastName" | "displayName">) {
  const named = [member.lastName, member.firstName].map((part) => part.trim()).filter(Boolean).join(" ");
  return named || member.displayName;
}

function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result ?? "");
      resolve(value.split(",")[1] ?? "");
    };
    reader.onerror = () => reject(reader.error ?? new Error("Workbook is invalid"));
    reader.readAsDataURL(file);
  });
}
