"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Preferences } from "@/components/preferences";
import { useTranslator } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/translate";
import { cn } from "@/lib/utils";

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
};

export function Field({ label, error, id, className, type, ...props }: FieldProps) {
  const t = useTranslator();
  const [visible, setVisible] = useState(false);
  const fieldId = id ?? props.name;
  const errorId = error && fieldId ? `${fieldId}-error` : undefined;
  const isPassword = type === "password";
  return (
    <div className="flex flex-col gap-1 text-sm">
      <label htmlFor={fieldId}>{label}</label>
      <div className="relative">
        <input
          id={fieldId}
          type={isPassword && visible ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          className={cn(
            "h-9 w-full rounded-md border bg-background px-3 outline-none",
            isPassword && "pr-10",
            error ? "border-destructive" : "border-input",
            className,
          )}
          {...props}
        />
        {isPassword ? (
          <button
            type="button"
            className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-muted-foreground hover:text-foreground"
            aria-label={visible ? t("auth.hidePassword") : t("auth.showPassword")}
            aria-pressed={visible}
            onClick={() => setVisible((current) => !current)}
          >
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        ) : null}
      </div>
      {error ? (
        <span id={errorId} className="text-destructive">
          {error}
        </span>
      ) : null}
    </div>
  );
}

export function FormShell({
  titleKey,
  preferences = false,
  children,
}: {
  titleKey: MessageKey;
  preferences?: boolean;
  children: ReactNode;
}) {
  const t = useTranslator();
  return (
    <main className="relative flex flex-1 flex-col items-center justify-center gap-6 px-6 py-24">
      {preferences ? (
        <div className="absolute right-4 top-4">
          <Preferences />
        </div>
      ) : null}
      <h1 className="text-2xl font-semibold tracking-tight">{t(titleKey)}</h1>
      {children}
    </main>
  );
}
