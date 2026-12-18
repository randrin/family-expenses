"use client";

import { useLocale } from "@/i18n/provider";
import { defaultPhoneCountry, phonePrefixOptions } from "@/lib/phone";

export function PhoneField({
  label,
  country,
  error,
  placeholder,
}: {
  label: string;
  country: string;
  error?: string;
  placeholder?: string;
}) {
  const { locale } = useLocale();
  const options = phonePrefixOptions(locale);
  const selected = defaultPhoneCountry(country, locale);

  return (
    <div className="flex flex-col gap-1 text-sm">
      <span>{label}</span>
      <div className="flex gap-2">
        <select
          name="phoneCountry"
          defaultValue={selected}
          aria-label={label}
          className="h-9 max-w-44 shrink-0 rounded-md border border-input bg-background px-2"
        >
          {options.map((option) => (
            <option key={option.code} value={option.code}>
              {option.label}
            </option>
          ))}
        </select>
        <input
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          className={`h-9 min-w-0 flex-1 rounded-md border bg-background px-3 outline-none ${error ? "border-destructive" : "border-input"}`}
        />
      </div>
      {error ? <span className="text-destructive">{error}</span> : null}
    </div>
  );
}
