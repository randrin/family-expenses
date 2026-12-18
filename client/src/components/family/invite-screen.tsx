"use client";

import Link from "next/link";
import { CircleCheck, Clock, House, KeyRound, Mail, MailQuestion, MailX, UserRound } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { AcceptInvitation } from "@/components/family/accept-invitation";
import { Preferences } from "@/components/preferences";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useInvitation } from "@/hooks/use-invitations";
import { useTranslator } from "@/i18n/provider";
import { cn } from "@/lib/utils";

const POINTS = [
  { icon: UserRound, title: "invite.pointAccount", body: "invite.pointAccountBody" },
  { icon: Mail, title: "invite.pointEmail", body: "invite.pointEmailBody" },
  { icon: House, title: "invite.pointHousehold", body: "invite.pointHouseholdBody" },
] as const;

const CLOSED = {
  revoked: { icon: MailX, title: "invite.revokedTitle", body: "invite.revokedBody", next: "invite.revokedNext" },
  expired: { icon: Clock, title: "invite.expiredTitle", body: "invite.expiredBody", next: "invite.expiredNext" },
  accepted: { icon: CircleCheck, title: "invite.acceptedTitle", body: "invite.acceptedBody", next: "invite.acceptedNext" },
  missing: { icon: MailQuestion, title: "invite.missingTitle", body: "invite.missingBody", next: "invite.missingNext" },
} as const;

export function InviteScreen({ token }: { token: string }) {
  const t = useTranslator();
  const invitation = useInvitation(token);
  const reduce = useReducedMotion();
  const preview = invitation.data;
  const closed = invitation.isError || !preview ? "missing" : preview.status === "pending" ? null : preview.status;

  return (
    <div className="landing-canvas relative flex min-h-full flex-1 flex-col">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <Glow className="-left-24 -top-16 size-[26rem] bg-[oklch(0.78_0.12_78/0.45)]" duration={14} />
        <Glow className="-right-16 top-24 size-80 bg-[oklch(0.72_0.16_28/0.38)]" duration={11} reverse />
      </div>

      <header className="sticky top-0 z-30 border-b border-foreground/10 bg-background/55 shadow-sm shadow-foreground/5 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="font-semibold tracking-tight">
            {t("app.name")}
          </Link>
          <div className="flex items-center gap-2">
            <Preferences />
            <Button asChild variant="outline" size="sm">
              <Link href="/">{t("invite.home")}</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(22rem,28rem)] lg:gap-16 lg:py-16">
        <motion.section
          className="max-w-xl"
          initial={reduce ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduce ? { duration: 0 } : { duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className="text-sm font-medium text-muted-foreground">{t("invite.title")}</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{t("invite.asideTitle")}</h1>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">{t("invite.lead")}</p>
          <ul className="mt-8 space-y-4">
            {POINTS.map((point) => (
              <li key={point.title} className="flex gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-card/80 shadow-sm">
                  <point.icon aria-hidden className="size-4" />
                </span>
                <span>
                  <span className="block text-sm font-semibold">{t(point.title)}</span>
                  <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{t(point.body)}</span>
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
            <div aria-hidden className="h-1 bg-gradient-to-r from-foreground via-foreground/30 to-destructive" />
            {invitation.isPending ? (
              <CardContent className="px-6 py-8">
                <p className="text-sm text-muted-foreground">{t("invite.loading")}</p>
              </CardContent>
            ) : closed ? (
              <ClosedInvitation
                kind={closed}
                name={preview ? `${preview.firstName} ${preview.lastName}` : null}
                family={preview?.familyName ?? null}
              />
            ) : (
              <>
                <CardHeader className="px-6 pt-6">
                  <span className="mb-3 flex size-11 items-center justify-center rounded-lg bg-muted">
                    <KeyRound aria-hidden className="size-5" />
                  </span>
                  <CardTitle className="text-2xl tracking-tight">
                    <h2>{t("invite.title")}</h2>
                  </CardTitle>
                  <CardDescription className="text-base leading-relaxed">
                    {t("invite.intro", { name: `${preview?.firstName} ${preview?.lastName}`, family: preview?.familyName ?? "" })}
                  </CardDescription>
                </CardHeader>
                <CardContent className="px-6 pb-6">
                  <AcceptInvitation token={token} />
                </CardContent>
              </>
            )}
          </Card>
        </motion.div>
      </main>

      <footer className="relative z-10 w-full border-t border-foreground/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>{t("app.copyright")}</p>
          <p>{t("app.tagline")}</p>
        </div>
      </footer>
    </div>
  );
}

function ClosedInvitation({
  kind,
  name,
  family,
}: {
  kind: keyof typeof CLOSED;
  name: string | null;
  family: string | null;
}) {
  const t = useTranslator();
  const copy = CLOSED[kind];
  const Icon = copy.icon;

  return (
    <>
      <CardHeader className="px-6 pt-6">
        <span
          className={cn(
            "mb-3 flex size-11 items-center justify-center rounded-lg",
            kind === "accepted" ? "bg-muted text-foreground" : "bg-destructive/10 text-destructive",
          )}
        >
          <Icon aria-hidden className="size-5" />
        </span>
        <CardTitle className="text-2xl tracking-tight">
          <h2>{t(copy.title)}</h2>
        </CardTitle>
        <CardDescription className="text-base leading-relaxed">{t(copy.body)}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 px-6 pb-6">
        {name && family ? (
          <p className="text-sm text-muted-foreground">
            {t("invite.for", { name })}
            <span className="mx-2">·</span>
            {t("invite.household", { family })}
          </p>
        ) : null}
        <p className="text-sm leading-relaxed">{t(copy.next)}</p>
        <Button asChild>
          <Link href="/">{t("invite.home")}</Link>
        </Button>
      </CardContent>
    </>
  );
}

function Glow({ className, duration, reverse = false }: { className: string; duration: number; reverse?: boolean }) {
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
