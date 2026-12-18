"use client";

import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { refreshSession } from "@/api/families";
import { CreateFamilyForm } from "@/components/family/create-family-form";
import { YearGrid } from "@/components/family/year-grid";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useCurrentFamily } from "@/hooks/use-family";
import { useTranslator } from "@/i18n/provider";

export function FamilyHome({ view = "charts" }: { view?: "charts" | "grid" }) {
  const { data: session, status, update } = useSession();
  const family = useCurrentFamily();
  const t = useTranslator();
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
        <YearGrid currency="EUR" view={view} />
      </section>
    );
  }

  if (family.isPending) return <p className="text-sm text-muted-foreground">{t("family.loading")}</p>;
  if (family.isError || !family.data) {
    return <p className="text-sm text-destructive">{t("family.loadError")}</p>;
  }

  return <YearGrid currency={family.data.currency} view={view} />;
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
