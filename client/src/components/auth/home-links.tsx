"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { useTranslator } from "@/i18n/provider";
import { cn } from "@/lib/utils";

export function HomeLinks({
  size = "default",
  compact = false,
  className,
}: {
  size?: "default" | "sm" | "lg";
  compact?: boolean;
  className?: string;
}) {
  const { status } = useSession();
  const t = useTranslator();

  if (status === "loading") return null;

  if (status === "authenticated") {
    return (
      <div className={cn("flex flex-wrap gap-3", className)}>
        <Button asChild size={size}>
          <Link href="/family">{t("home.myFamily")}</Link>
        </Button>
      </div>
    );
  }

  if (compact) {
    return (
      <Button asChild size={size === "default" ? "sm" : size}>
        <Link href="/auth/signin">{t("home.signIn")}</Link>
      </Button>
    );
  }

  return (
    <div className={cn("flex flex-wrap gap-3", className)}>
      <Button asChild size={size}>
        <Link href="/auth/signup">{t("home.signUp")}</Link>
      </Button>
      <Button asChild size={size} variant="outline">
        <Link href="/auth/signin">{t("home.signIn")}</Link>
      </Button>
    </div>
  );
}
