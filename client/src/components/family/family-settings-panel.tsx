"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { useCurrentFamily, useUpdateFamily } from "@/hooks/use-family";
import { useLocale, useTranslator } from "@/i18n/provider";
import { zodFieldErrors } from "@/lib/form-errors";
import { countryOptions, currencyOptions } from "@/lib/iso";
import { updateFamilySchema } from "@/schemas/family.schema";

const selectClassName = "h-9 w-full rounded-md border border-input bg-background px-3 disabled:opacity-60";

export function FamilySettingsPanel() {
  const family = useCurrentFamily();
  const update = useUpdateFamily();
  const t = useTranslator();
  const { locale } = useLocale();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const countries = useMemo(() => countryOptions(locale), [locale]);
  const currencies = useMemo(() => currencyOptions(locale), [locale]);

  if (family.isPending) return <p className="text-sm text-muted-foreground">{t("family.loading")}</p>;
  if (family.isError || !family.data) return <p className="text-sm text-destructive">{t("family.loadError")}</p>;

  const current = family.data;
  const owner = current.role === "owner";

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
    <div className="flex max-w-lg flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("family.settingsTitle")}</h1>
        <p className="text-sm text-muted-foreground">{t("family.settingsLead")}</p>
      </div>
      <p className="text-sm">
        {t("family.shareCode")} <span className="font-mono">{current.code}</span>
      </p>
      <p className="text-sm text-muted-foreground">{t("family.codeFixed")}</p>
      {owner ? null : <p className="text-sm text-muted-foreground">{t("family.ownerOnly")}</p>}
      <form
        key={`${current.name}|${current.country}|${current.address}|${current.currency}`}
        action={onSubmit}
        className="flex flex-col gap-3"
      >
        <Field label={t("family.name")} name="name" defaultValue={current.name} readOnly={!owner} required error={errors.name ? t(errors.name) : undefined} />
        <label className="flex flex-col gap-1 text-sm">
          {t("family.country")}
          <select name="country" defaultValue={current.country.trim().toUpperCase()} required disabled={!owner} className={selectClassName}>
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
          defaultValue={current.address}
          placeholder={t("family.optional")}
          readOnly={!owner}
          error={errors.address ? t(errors.address) : undefined}
        />
        <label className="flex flex-col gap-1 text-sm">
          {t("family.currency")}
          <select name="currency" defaultValue={current.currency.trim().toUpperCase()} required disabled={!owner} className={selectClassName}>
            {currencies.map((currency) => (
              <option key={currency.code} value={currency.code}>
                {currency.label}
              </option>
            ))}
          </select>
          {errors.currency ? <span className="text-destructive">{t(errors.currency)}</span> : null}
        </label>
        {owner ? (
          <Button type="submit" disabled={update.isPending} className="self-start">
            {update.isPending ? t("family.saving") : t("family.save")}
          </Button>
        ) : null}
      </form>
    </div>
  );
}
