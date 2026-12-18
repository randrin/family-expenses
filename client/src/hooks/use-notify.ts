"use client";

import { toast } from "sonner";
import { apiErrorDetails } from "@/api/errors";
import { useTranslator } from "@/i18n/provider";

export function useNotify() {
  const t = useTranslator();
  return {
    success(key: string, values?: Record<string, string | number>) {
      toast.success(t(key, values));
    },
    warning(key: string, values?: Record<string, string | number>) {
      toast.warning(t(key, values));
    },
    alert(key: string, values?: Record<string, string | number>) {
      toast.error(t(key, values));
    },
    error(error: unknown) {
      const details = apiErrorDetails(error);
      toast.error(
        details.message === "Already in a family" && details.familyName
          ? t("error.alreadyInFamilyNamed", { family: details.familyName })
          : t(details.message),
      );
    },
  };
}
