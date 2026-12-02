"use client";

import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { api } from "@/api/client";
import { useTranslator } from "@/i18n/provider";

type Me = { displayName: string };

export function SessionStatus() {
  const { status } = useSession();
  const t = useTranslator();
  const me = useQuery({
    queryKey: ["auth", "me"],
    enabled: status === "authenticated",
    queryFn: async () => (await api.get<Me>("/auth/me")).data,
  });

  if (status !== "authenticated") return null;

  return <p className="text-sm text-muted-foreground">{me.data?.displayName ?? t("home.signedIn")}</p>;
}
