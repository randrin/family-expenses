"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Ban,
  CalendarDays,
  Check,
  KeyRound,
  Landmark,
  Shield,
  Tags,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { HomeLinks } from "@/components/auth/home-links";
import { SessionStatus } from "@/components/auth/session-status";
import { Preferences } from "@/components/preferences";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useTranslator } from "@/i18n/provider";
import { cn } from "@/lib/utils";

const MotionCard = motion.create(Card);

const cardSurface =
  "border-white/70 bg-card/85 shadow-xl shadow-foreground/15 backdrop-blur-md dark:border-white/10";

const spring = { type: "spring" as const, stiffness: 380, damping: 28 };

const NAV = [
  { href: "#besoin", label: "landing.nav.need" },
  { href: "#mouvement", label: "landing.nav.movement" },
  { href: "#foyer", label: "landing.nav.household" },
  { href: "#regles", label: "landing.nav.rules" },
] as const;

const NEEDS = [
  { icon: Users, title: "landing.need.shared.title", body: "landing.need.shared.body" },
  { icon: CalendarDays, title: "landing.need.month.title", body: "landing.need.month.body" },
  { icon: Ban, title: "landing.need.trace.title", body: "landing.need.trace.body" },
] as const;

const FACTS = [
  { icon: Wallet, title: "landing.movement.amount.title", body: "landing.movement.amount.body" },
  { icon: CalendarDays, title: "landing.movement.date.title", body: "landing.movement.date.body" },
  { icon: Tags, title: "landing.movement.category.title", body: "landing.movement.category.body" },
  { icon: UserRound, title: "landing.movement.assignee.title", body: "landing.movement.assignee.body" },
] as const;

const STEPS = [
  { icon: UserRound, title: "landing.step.account.title", body: "landing.step.account.body" },
  { icon: Landmark, title: "landing.step.create.title", body: "landing.step.create.body" },
  { icon: KeyRound, title: "landing.step.join.title", body: "landing.step.join.body" },
  { icon: Wallet, title: "landing.step.record.title", body: "landing.step.record.body" },
] as const;

const RULES = [
  { value: "cents", q: "landing.rules.cents.q", a: "landing.rules.cents.a" },
  { value: "sense", q: "landing.rules.sense.q", a: "landing.rules.sense.a" },
  { value: "general", q: "landing.rules.general.q", a: "landing.rules.general.a" },
  { value: "seed", q: "landing.rules.seed.q", a: "landing.rules.seed.a" },
  { value: "void", q: "landing.rules.void.q", a: "landing.rules.void.a" },
  { value: "currency", q: "landing.rules.currency.q", a: "landing.rules.currency.a" },
] as const;

const LEDGER = [
  {
    who: "landing.ledger.row1.who",
    what: "landing.ledger.row1.what",
    amount: "landing.ledger.row1.amount",
    direction: "in",
    voided: false,
  },
  {
    who: "landing.ledger.row2.who",
    what: "landing.ledger.row2.what",
    amount: "landing.ledger.row2.amount",
    direction: "out",
    voided: false,
  },
  {
    who: "landing.ledger.row3.who",
    what: "landing.ledger.row3.what",
    amount: "landing.ledger.row3.amount",
    direction: "out",
    voided: false,
  },
  {
    who: "landing.ledger.row4.who",
    what: "landing.ledger.row4.what",
    amount: "landing.ledger.row4.amount",
    direction: "out",
    voided: false,
  },
  {
    who: "landing.ledger.row5.who",
    what: "landing.ledger.row5.what",
    amount: "landing.ledger.row5.amount",
    direction: "out",
    voided: true,
  },
] as const;

export function HomeLanding() {
  const t = useTranslator();

  return (
    <div id="top" className="landing-canvas flex flex-1 flex-col">
      <header className="sticky top-0 z-30 border-b border-foreground/10 bg-background/55 shadow-sm shadow-foreground/5 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <a href="#top" className="shrink-0 font-semibold tracking-tight">
            {t("app.name")}
          </a>
          <nav className="hidden items-center gap-5 lg:flex" aria-label={t("app.name")}>
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                {t(item.label)}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <div className="hidden md:block">
              <SessionStatus />
            </div>
            <Preferences />
            <HomeLinks compact size="sm" />
          </div>
        </div>
      </header>

      <main className="flex flex-1 flex-col">
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:3.5rem_3.5rem] opacity-40 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]"
          />
          <Glow className="-left-24 -top-20 size-[28rem] bg-[oklch(0.78_0.12_78/0.45)]" duration={14} />
          <Glow className="-right-16 top-24 size-80 bg-[oklch(0.72_0.16_28/0.4)]" duration={11} reverse />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:py-24">
            <Rise>
              <p className="text-sm font-medium text-muted-foreground">{t("landing.eyebrow")}</p>
              <h1 className="mt-3 max-w-xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
                {t("landing.title")}
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                {t("landing.lead")}
              </p>
              <HomeLinks size="lg" className="mt-8" />
            </Rise>
            <Rise delay={140}>
              <Float>
                <LedgerPreview />
              </Float>
            </Rise>
          </div>
        </section>

        <section id="besoin" className="relative scroll-mt-20 overflow-hidden border-t border-foreground/10">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <Rise>
              <SectionHeading
                kicker={t("landing.need.kicker")}
                title={t("landing.need.title")}
                lead={t("landing.need.lead")}
              />
            </Rise>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {NEEDS.map((item, index) => (
                <Rise key={item.title} delay={index * 80}>
                  <FeatureCard icon={item.icon} title={t(item.title)} body={t(item.body)} />
                </Rise>
              ))}
            </div>
          </div>
        </section>

        <section id="mouvement" className="relative scroll-mt-20 overflow-hidden border-t border-foreground/10">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <Rise>
              <SectionHeading
                kicker={t("landing.movement.kicker")}
                title={t("landing.movement.title")}
                lead={t("landing.movement.lead")}
              />
            </Rise>
            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              {FACTS.map((item, index) => (
                <Rise key={item.title} delay={index * 70}>
                  <FeatureCard icon={item.icon} title={t(item.title)} body={t(item.body)} />
                </Rise>
              ))}
            </div>
          </div>
        </section>

        <section id="foyer" className="relative scroll-mt-20 overflow-hidden border-t border-foreground/10">
          <Glow className="-right-24 top-24 size-80 bg-[oklch(0.74_0.1_155/0.4)]" duration={13} reverse />
          <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <Rise>
              <SectionHeading
                kicker={t("landing.household.kicker")}
                title={t("landing.household.title")}
                lead={t("landing.household.lead")}
              />
            </Rise>
            <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, index) => (
                <li key={step.title}>
                  <Rise delay={index * 80} className="h-full">
                    <MotionCard
                      className={cn("h-full gap-4", cardSurface)}
                      whileHover={{ y: -6 }}
                      transition={spring}
                    >
                      <CardHeader className="gap-3">
                        <div className="flex items-center justify-between">
                          <span className="flex size-10 items-center justify-center rounded-lg bg-muted text-foreground">
                            <step.icon aria-hidden className="size-4" />
                          </span>
                          <Badge variant="secondary">{index + 1}</Badge>
                        </div>
                        <CardTitle className="text-base">{t(step.title)}</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-sm leading-relaxed text-muted-foreground">{t(step.body)}</p>
                      </CardContent>
                    </MotionCard>
                  </Rise>
                </li>
              ))}
            </ol>

            <div className="mt-14" id="roles">
              <Rise>
                <SectionHeading kicker={t("landing.roles.kicker")} title={t("landing.roles.title")} />
              </Rise>
              <div className="mt-8 grid gap-4 lg:grid-cols-2">
              <Rise>
                <RoleCard
                  icon={Users}
                  title={t("landing.roles.member.title")}
                  points={[
                    t("landing.roles.member.1"),
                    t("landing.roles.member.2"),
                    t("landing.roles.member.3"),
                  ]}
                />
              </Rise>
              <Rise delay={90}>
                <RoleCard
                  icon={Shield}
                  title={t("landing.roles.owner.title")}
                  points={[
                    t("landing.roles.owner.1"),
                    t("landing.roles.owner.2"),
                    t("landing.roles.owner.3"),
                  ]}
                />
              </Rise>
              </div>
            </div>
          </div>
        </section>

        <section id="regles" className="relative scroll-mt-20 overflow-hidden border-t border-foreground/10">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:py-20">
            <Rise>
              <SectionHeading kicker={t("landing.rules.kicker")} title={t("landing.rules.title")} />
            </Rise>
            <Rise delay={100}>
              <MotionCard className={cn(cardSurface, "shadow-xl")} whileHover={{ y: -4 }} transition={spring}>
                <CardContent>
                  <Accordion type="single" collapsible defaultValue="cents">
                    {RULES.map((rule) => (
                      <AccordionItem key={rule.value} value={rule.value}>
                        <AccordionTrigger>{t(rule.q)}</AccordionTrigger>
                        <AccordionContent className="text-muted-foreground leading-relaxed">
                          {t(rule.a)}
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </CardContent>
              </MotionCard>
            </Rise>
          </div>
        </section>

        <section className="relative mt-auto w-full border-t border-foreground/10">
          <div
            aria-hidden
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-foreground via-foreground/30 to-destructive"
          />
          <Glow className="-bottom-24 left-1/4 size-96 bg-[oklch(0.7_0.1_255/0.4)]" duration={16} />
          <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-12 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:gap-10 lg:py-16">
            <Rise className="max-w-xl">
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("landing.cta.title")}</h2>
              <p className="mt-3 text-base leading-relaxed text-muted-foreground">{t("landing.cta.lead")}</p>
            </Rise>
            <Rise delay={80}>
              <HomeLinks size="lg" className="w-full lg:w-auto [&_a]:w-full lg:[&_a]:w-auto" />
            </Rise>
          </div>
        </section>
      </main>

      <footer className="w-full border-t border-foreground/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>{t("app.copyright")}</p>
          <p>{t("app.tagline")}</p>
        </div>
      </footer>
    </div>
  );
}

function LedgerPreview() {
  const t = useTranslator();

  const reduce = useReducedMotion();

  return (
    <MotionCard
      className={cn(cardSurface, "shadow-2xl shadow-foreground/30")}
      aria-label={t("landing.ledger.caption")}
      whileHover={{ y: -4 }}
      transition={spring}
    >
      <CardHeader className="gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardDescription>{t("landing.ledger.caption")}</CardDescription>
            <CardTitle className="mt-1 text-lg">{t("landing.ledger.month")}</CardTitle>
          </div>
        </div>
        <div className="space-y-3">
          <Meter
            label={t("landing.ledger.income")}
            total={t("landing.ledger.incomeTotal")}
            width="100%"
            tone="in"
            delay={280}
          />
          <Meter
            label={t("landing.ledger.outflow")}
            total={t("landing.ledger.outflowTotal")}
            width="9%"
            tone="out"
            delay={420}
          />
        </div>
        <p className="text-xs text-muted-foreground">{t("landing.ledger.separate")}</p>
      </CardHeader>
      <CardContent>
        <Separator />
        <ul className="mt-1">
          {LEDGER.map((row, index) => (
            <motion.li
              key={`${row.who}-${row.amount}`}
              initial={reduce ? false : { opacity: 0, x: -16 }}
              animate={{ opacity: row.voided ? 0.6 : 1, x: 0 }}
              transition={{ delay: reduce ? 0 : 0.4 + index * 0.09, duration: reduce ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="flex items-center gap-3 py-3">
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-full",
                    row.direction === "in" ? "bg-muted text-foreground" : "bg-destructive/10 text-destructive",
                  )}
                >
                  {row.direction === "in" ? (
                    <ArrowDownLeft aria-hidden className="size-4" />
                  ) : (
                    <ArrowUpRight aria-hidden className="size-4" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={cn("truncate text-sm font-medium", row.voided && "line-through")}>
                    {t(row.what)}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{t(row.who)}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className={cn("text-sm font-medium tabular-nums", row.voided && "line-through")}>
                    {t(row.amount)}
                  </span>
                  {row.voided ? (
                    <Badge variant="destructive">{t("landing.ledger.void")}</Badge>
                  ) : null}
                </div>
              </div>
              {index < LEDGER.length - 1 ? <Separator /> : null}
            </motion.li>
          ))}
        </ul>
        <p className="pt-3 text-xs text-muted-foreground">{t("landing.ledger.ignored")}</p>
      </CardContent>
    </MotionCard>
  );
}

function Meter({
  label,
  total,
  width,
  tone,
  delay,
}: {
  label: string;
  total: string;
  width: string;
  tone: "in" | "out";
  delay: number;
}) {
  const reduce = useReducedMotion();

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium tabular-nums">{total}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <motion.div
          className={cn(
            "h-full origin-left rounded-full",
            tone === "in"
              ? "bg-gradient-to-r from-foreground to-foreground/70"
              : "bg-gradient-to-r from-destructive to-destructive/60",
          )}
          style={{ width }}
          initial={reduce ? false : { scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ delay: reduce ? 0 : delay / 1000, duration: reduce ? 0 : 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
    </div>
  );
}

function FeatureCard({
  icon: Icon,
  title,
  body,
}: {
  icon: typeof Wallet;
  title: string;
  body: string;
}) {
  return (
    <MotionCard
      className={cn("h-full gap-4", cardSurface)}
      whileHover={{ y: -6 }}
      transition={spring}
    >
      <CardHeader>
        <span className="flex size-10 items-center justify-center rounded-lg bg-gradient-to-br from-muted to-background shadow-sm">
          <Icon aria-hidden className="size-4" />
        </span>
        <CardTitle className="text-base">
          <h3 className="text-base font-semibold">{title}</h3>
        </CardTitle>
        <CardDescription className="leading-relaxed">{body}</CardDescription>
      </CardHeader>
    </MotionCard>
  );
}

function RoleCard({
  icon: Icon,
  title,
  points,
}: {
  icon: typeof Users;
  title: string;
  points: string[];
}) {
  return (
    <MotionCard className={cn("h-full", cardSurface)} whileHover={{ y: -6 }} transition={spring}>
      <CardHeader>
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-lg bg-gradient-to-br from-muted to-background shadow-sm">
            <Icon aria-hidden className="size-4" />
          </span>
          <CardTitle className="text-base">
            <h3 className="text-base font-semibold">{title}</h3>
          </CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <ul className="space-y-2.5">
          {points.map((point) => (
            <li key={point} className="flex gap-2 text-sm leading-relaxed text-muted-foreground">
              <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-foreground" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </MotionCard>
  );
}

function SectionHeading({ kicker, title, lead }: { kicker: string; title: string; lead?: string }) {
  return (
    <div className="max-w-2xl">
      <p className="text-sm font-medium text-muted-foreground">{kicker}</p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{title}</h2>
      {lead ? <p className="mt-3 leading-relaxed text-muted-foreground">{lead}</p> : null}
    </div>
  );
}

function Rise({
  delay = 0,
  className,
  children,
}: {
  delay?: number;
  className?: string;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -48px 0px" }}
      transition={
        reduce
          ? { duration: 0 }
          : { duration: 0.6, delay: delay / 1000, ease: [0.22, 1, 0.36, 1] }
      }
    >
      {children}
    </motion.div>
  );
}

function Float({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      animate={reduce ? undefined : { y: [0, -10, 0] }}
      transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
    >
      {children}
    </motion.div>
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
      className={cn("pointer-events-none absolute rounded-full blur-3xl", className)}
      animate={reduce ? undefined : { x: reverse ? [0, -28, 0] : [0, 28, 0], y: [0, 18, 0] }}
      transition={{ duration, repeat: Infinity, ease: "easeInOut" }}
    />
  );
}
