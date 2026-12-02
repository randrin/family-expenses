"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useLocale, useTranslator } from "@/i18n/provider";

export function Preferences() {
  return (
    <div className="flex items-center gap-1">
      <LanguageSwitch />
      <ThemeToggle />
    </div>
  );
}

function LanguageSwitch() {
  const t = useTranslator();
  const { locale, setLocale } = useLocale();

  return (
    <div className="flex items-center rounded-md border border-border" role="group" aria-label={t("locale.label")}>
      <Button
        type="button"
        variant={locale === "fr" ? "secondary" : "ghost"}
        size="sm"
        className="px-2.5"
        aria-label={t("locale.fr")}
        aria-pressed={locale === "fr"}
        onClick={() => setLocale("fr")}
      >
        <span aria-hidden>🇫🇷</span>
        FR
      </Button>
      <Button
        type="button"
        variant={locale === "en" ? "secondary" : "ghost"}
        size="sm"
        className="px-2.5"
        aria-label={t("locale.en")}
        aria-pressed={locale === "en"}
        onClick={() => setLocale("en")}
      >
        <span aria-hidden>🇬🇧</span>
        EN
      </Button>
    </div>
  );
}

function ThemeToggle() {
  const t = useTranslator();
  const { resolvedTheme, setTheme } = useTheme();
  const [ready, setReady] = useState(false);

  useEffect(() => setReady(true), []);

  const dark = ready && resolvedTheme === "dark";

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={ready ? (dark ? t("theme.toLight") : t("theme.toDark")) : t("theme.switch")}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      {dark ? <Sun /> : <Moon />}
    </Button>
  );
}
