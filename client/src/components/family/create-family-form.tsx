"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { useCreateFamily } from "@/hooks/use-family";
import { useLocale, useTranslator } from "@/i18n/provider";
import { zodFieldErrors } from "@/lib/form-errors";
import { countryOptions, currencyOptions } from "@/lib/iso";
import { createFamilySchema } from "@/schemas/family.schema";

const selectClassName = "h-9 w-full rounded-md border border-input bg-background px-3";

export function CreateFamilyForm({ complete = false }: { complete?: boolean }) {
  const create = useCreateFamily();
  const t = useTranslator();
  const { locale } = useLocale();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const countries = useMemo(() => countryOptions(locale), [locale]);
  const currencies = useMemo(() => currencyOptions(locale), [locale]);

  async function onSubmit(formData: FormData) {
    const parsed = createFamilySchema.safeParse({
      country: formData.get("country"),
      address: formData.get("address"),
      currency: formData.get("currency"),
    });
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    create.mutate(parsed.data);
  }

  return (
    <form action={onSubmit} className="flex w-full flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm">
        {t("family.country")}
        <select name="country" defaultValue="" required className={selectClassName}>
          <option value="">{t("family.chooseCountry")}</option>
          {countries.map((country) => (
            <option key={country.code} value={country.code}>
              {country.label}
            </option>
          ))}
        </select>
        {errors.country ? <span className="text-destructive">{t(errors.country)}</span> : null}
      </label>
      <Field
        label={t("family.address")}
        name="address"
        placeholder={t("family.optional")}
        error={errors.address ? t(errors.address) : undefined}
      />
      <label className="flex flex-col gap-1 text-sm">
        {t("family.currency")}
        <select name="currency" defaultValue="" required className={selectClassName}>
          <option value="">{t("family.chooseCurrency")}</option>
          {currencies.map((currency) => (
            <option key={currency.code} value={currency.code}>
              {currency.label}
            </option>
          ))}
        </select>
        {errors.currency ? <span className="text-destructive">{t(errors.currency)}</span> : null}
      </label>
      <Button type="submit" disabled={create.isPending}>
        {create.isPending ? t(complete ? "family.saving" : "family.creating") : t(complete ? "family.save" : "family.create")}
      </Button>
      <p className="text-sm text-muted-foreground">
        {t("family.haveCode")}{" "}
        <Link href="/family/join" className="text-foreground underline">
          {t("family.joinLink")}
        </Link>
      </p>
    </form>
  );
}
