"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { LOCALE_COOKIE, translate, type Locale } from "@/i18n/translate";

const LocaleContext = createContext<{
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string, values?: Record<string, string | number>) => string;
}>({
  locale: "fr",
  setLocale: () => undefined,
  t: (key) => key,
});

export function LocaleProvider({ initialLocale, children }: { initialLocale: Locale; children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  useEffect(() => {
    const match = document.cookie.match(/(?:^|; )fe-locale=(fr|en)/);
    const stored = match?.[1] === "en" ? "en" : "fr";
    setLocaleState(stored);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  function setLocale(next: Locale) {
    setLocaleState(next);
    document.cookie = `${LOCALE_COOKIE}=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
  }

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t: (key, values) => translate(key, locale, values) }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useTranslator() {
  return useContext(LocaleContext).t;
}

export function useLocale() {
  const { locale, setLocale } = useContext(LocaleContext);
  return { locale, setLocale };
}
