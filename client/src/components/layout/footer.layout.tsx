"use client";

import { Separator } from "@/components/ui/separator";
import { useTranslator } from "@/i18n/provider";

export function FooterLayout() {
  const t = useTranslator();

  return (
    <footer className="flex h-14 shrink-0 items-center border-t bg-background">
      <div className="flex w-full items-center justify-between gap-2 px-4 text-sm text-muted-foreground">
        <p>{t("app.copyright")}</p>
        <div className="flex items-center gap-4">
          <span>{t("app.footerTrack")}</span>
          <Separator orientation="vertical" className="h-4" />
          <span>{t("app.footerFlow")}</span>
        </div>
      </div>
    </footer>
  );
}
