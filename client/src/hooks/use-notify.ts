"use client";

import { toast } from "sonner";
import { apiErrorMessage } from "@/api/errors";
import { useTranslator } from "@/i18n/provider";

export function useNotify() {
  const t = useTranslator();
  return {
    success(key: string) {
      toast.success(t(key));
    },
    error(error: unknown) {
      toast.error(t(apiErrorMessage(error)));
    },
  };
}
