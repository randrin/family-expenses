"use client";

import Link from "next/link";
import { Ban, CalendarDays, Users } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";
import { Preferences } from "@/components/preferences";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useTranslator } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/translate";
import { cn } from "@/lib/utils";

const POINTS = [
  { icon: Users, title: "landing.need.shared.title", body: "landing.need.shared.body" },
  { icon: CalendarDays, title: "landing.need.month.title", body: "landing.need.month.body" },
  { icon: Ban, title: "landing.need.trace.title", body: "landing.need.trace.body" },
] as const;

export function AuthCanvas({
  titleKey,
  leadKey,
  children,
}: {
  titleKey: MessageKey;
  leadKey: MessageKey;
  children: ReactNode;
}) {
  const t = useTranslator();
  const reduce = useReducedMotion();

  return (
    <div className="landing-canvas relative flex min-h-full flex-1 flex-col">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <Glow className="-left-24 -top-16 size-[26rem] bg-[oklch(0.78_0.12_78/0.45)]" duration={14} />
        <Glow className="-right-16 top-24 size-80 bg-[oklch(0.72_0.16_28/0.38)]" duration={11} reverse />
        <Glow className="bottom-0 left-1/3 size-96 bg-[oklch(0.7_0.1_255/0.35)]" duration={16} />
      </div>

      <header className="relative z-10 flex items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/" className="font-semibold tracking-tight">
          {t("app.name")}
        </Link>
        <Preferences />
      </header>

      <main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(22rem,28rem)] lg:gap-16">
        <motion.section
          className="max-w-xl"
          initial={reduce ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduce ? { duration: 0 } : { duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className="text-sm font-medium text-muted-foreground">{t("landing.eyebrow")}</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            {t("landing.title")}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">{t("landing.lead")}</p>
          <ul className="mt-8 space-y-4">
            {POINTS.map((point) => (
              <li key={point.title} className="flex gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-card/80 shadow-sm">
                  <point.icon aria-hidden className="size-4" />
                </span>
                <span>
                  <span className="block text-sm font-semibold">{t(point.title)}</span>
                  <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
                    {t(point.body)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </motion.section>

        <motion.div
          className="w-full lg:justify-self-end"
          initial={reduce ? false : { opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduce ? { duration: 0 } : { duration: 0.6, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
        >
          <Card className="gap-4 overflow-hidden border-white/70 bg-card/85 py-0 shadow-2xl shadow-foreground/15 backdrop-blur-md dark:border-white/10">
            <div
              aria-hidden
              className="h-1 bg-gradient-to-r from-foreground via-foreground/30 to-destructive"
            />
            <CardHeader className="px-6 pt-6">
              <CardTitle className="text-2xl tracking-tight">
                <h1>{t(titleKey)}</h1>
              </CardTitle>
              <CardDescription className="text-base leading-relaxed">{t(leadKey)}</CardDescription>
            </CardHeader>
            <CardContent className="px-6 pb-6">{children}</CardContent>
          </Card>
        </motion.div>
      </main>
    </div>
  );
}

function Glow({
  className,
  duration,
  reverse = false,
}: {
  className: string;
  duration: number;
  reverse?: boolean;
}) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      aria-hidden
      className={cn("absolute rounded-full blur-3xl", className)}
      animate={reduce ? undefined : { x: reverse ? [0, -24, 0] : [0, 24, 0], y: [0, 16, 0] }}
      transition={{ duration, repeat: Infinity, ease: "easeInOut" }}
    />
  );
}
