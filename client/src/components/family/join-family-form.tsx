"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { useJoinFamily } from "@/hooks/use-family";
import { useTranslator } from "@/i18n/provider";
import { zodFieldErrors } from "@/lib/form-errors";
import { joinFamilySchema } from "@/schemas/family.schema";

export function JoinFamilyForm() {
  const join = useJoinFamily();
  const t = useTranslator();
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(formData: FormData) {
    const parsed = joinFamilySchema.safeParse({ code: formData.get("code") });
    if (!parsed.success) {
      setError(zodFieldErrors(parsed.error).code ?? "validation.codeInvalid");
      return;
    }
    setError(null);
    join.mutate(parsed.data.code);
  }

  return (
    <form action={onSubmit} className="flex w-full max-w-sm flex-col gap-3">
      <Field label={t("family.code")} name="code" inputMode="numeric" autoComplete="off" error={error ? t(error) : undefined} required />
      <Button type="submit" disabled={join.isPending}>
        {join.isPending ? t("family.checking") : t("family.join")}
      </Button>
      <p className="text-sm text-muted-foreground">
        {t("family.noCode")}{" "}
        <Link href="/family" className="text-foreground underline">
          {t("family.completeLink")}
        </Link>
      </p>
    </form>
  );
}
