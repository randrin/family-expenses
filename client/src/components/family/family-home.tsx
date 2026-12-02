"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { refreshSession } from "@/api/families";
import { CreateFamilyForm } from "@/components/family/create-family-form";
import { YearGrid } from "@/components/family/year-grid";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { useCurrentFamily, useUpdateFamily } from "@/hooks/use-family";
import { useLocale, useTranslator } from "@/i18n/provider";
import { countryLabel } from "@/lib/iso";
import { zodFieldErrors } from "@/lib/form-errors";
import { updateFamilySchema } from "@/schemas/family.schema";

export function FamilyHome() {
  const { data: session, status, update } = useSession();
  const family = useCurrentFamily();
  const t = useTranslator();
  const { locale } = useLocale();
  const missingFamily = status === "authenticated" && !session?.familyId;
  const recovered = useQuery({
    queryKey: ["auth", "refresh"],
    enabled: missingFamily,
    queryFn: refreshSession,
    retry: false,
  });

  useEffect(() => {
    const next = recovered.data;
    if (!next?.user.familyId) return;
    void update({ accessToken: next.accessToken, familyId: next.user.familyId, role: next.user.role });
  }, [recovered.data, update]);

  if (status === "loading" || (missingFamily && recovered.isPending)) {
    return <p className="text-sm text-muted-foreground">{t("family.loading")}</p>;
  }
  if (missingFamily && !recovered.data?.user.familyId) {
    return (
      <section className="flex w-full flex-col gap-8">
        <HouseholdNotice />
        <YearGrid currency="EUR" />
      </section>
    );
  }

  if (family.isPending) return <p className="text-sm text-muted-foreground">{t("family.loading")}</p>;
  if (family.isError || !family.data) {
    return <p className="text-sm text-destructive">{t("family.loadError")}</p>;
  }

  const current = family.data;
  return (
    <section className="flex w-full flex-col gap-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{current.name}</h1>
        <p className="text-sm text-muted-foreground">
          {t("family.shareCode")} <span className="font-mono text-foreground">{current.code}</span>
        </p>
        <p className="text-sm text-muted-foreground">
          {[current.address, countryLabel(current.country, locale), current.currency].filter((part) => part.trim() !== "").join(" · ")}
        </p>
        <div className="flex gap-4">
          <Link href="/family/members" className="text-sm underline">
            {t("nav.members")}
          </Link>
          <Link href="/family/categories" className="text-sm underline">
            {t("nav.categories")}
          </Link>
        </div>
      </div>
      <YearGrid currency={current.currency} />
      {current.role === "owner" ? (
        <div className="max-w-lg">
          <FamilyEditor initial={current} />
        </div>
      ) : null}
    </section>
  );
}

function HouseholdNotice() {
  const t = useTranslator();
  const [open, setOpen] = useState(false);

  return (
    <>
      <div role="status" className="flex flex-col gap-3 rounded-md border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p>{t("family.completeAlert")}</p>
        <Button type="button" size="sm" className="self-start" onClick={() => setOpen(true)}>
          {t("family.completeCta")}
        </Button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="gap-0 p-0 sm:max-w-md">
          <DialogHeader className="border-b px-6 py-5 pr-12">
            <DialogTitle>{t("family.completeLink")}</DialogTitle>
            <DialogDescription>{t("family.completeAlert")}</DialogDescription>
          </DialogHeader>
          <div className="px-6 py-5">
            <CreateFamilyForm complete />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function FamilyEditor({
  initial,
}: {
  initial: { name: string; country: string; address: string; currency: string };
}) {
  const update = useUpdateFamily();
  const t = useTranslator();
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function onSubmit(formData: FormData) {
    const parsed = updateFamilySchema.safeParse({
      name: formData.get("name"),
      country: formData.get("country"),
      address: formData.get("address"),
      currency: formData.get("currency"),
    });
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    update.mutate(parsed.data);
  }

  return (
    <form action={onSubmit} className="flex flex-col gap-3">
      <Field label={t("family.name")} name="name" defaultValue={initial.name} error={errors.name ? t(errors.name) : undefined} required />
      <Field label={t("family.country")} name="country" defaultValue={initial.country} error={errors.country ? t(errors.country) : undefined} required />
      <Field label={t("family.address")} name="address" defaultValue={initial.address} placeholder={t("family.optional")} error={errors.address ? t(errors.address) : undefined} />
      <Field label={t("family.currency")} name="currency" defaultValue={initial.currency} maxLength={3} error={errors.currency ? t(errors.currency) : undefined} required />
      <Button type="submit" disabled={update.isPending}>
        {update.isPending ? t("family.saving") : t("family.save")}
      </Button>
    </form>
  );
}
