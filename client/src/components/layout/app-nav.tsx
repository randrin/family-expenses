"use client";

import { ChartColumn, Files, Gauge, Grid3x3, Home, Receipt, Shield, Tags, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { useTranslator } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/translate";

const links = [
  { title: "nav.home", url: "/family", icon: Home, exact: true },
  { title: "nav.grid", url: "/family/grid", icon: Grid3x3, exact: false },
  { title: "nav.members", url: "/family/members", icon: Users, exact: false },
  { title: "nav.categories", url: "/family/categories", icon: Tags, exact: false },
  { title: "nav.limits", url: "/family/limits", icon: Gauge, exact: false },
  { title: "nav.movements", url: "/family/movements", icon: Receipt, exact: false },
  { title: "nav.charts", url: "/family/charts", icon: ChartColumn, exact: false },
  { title: "nav.data", url: "/family/data", icon: Files, exact: false },
] as const satisfies ReadonlyArray<{ title: MessageKey; url: string; icon: typeof Home; exact: boolean }>;

function isActive(pathname: string, url: string, exact: boolean) {
  if (exact) return pathname === url;
  return pathname === url || pathname.startsWith(`${url}/`);
}

export function AppNav() {
  const pathname = usePathname();
  const { data } = useSession();
  const t = useTranslator();
  const items = data?.familyId ? links : links.filter((link) => link.url === "/family");
  const platform = data?.platformRole === "super-admin";

  return (
    <>
      <SidebarGroup>
        <SidebarGroupLabel>{t("nav.group")}</SidebarGroupLabel>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.url}>
              <SidebarMenuButton asChild isActive={isActive(pathname, item.url, item.exact)} tooltip={t(item.title)}>
                <Link href={item.url}>
                  <item.icon />
                  <span>{t(item.title)}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroup>
      {platform ? (
        <SidebarGroup>
          <SidebarGroupLabel>{t("nav.platformGroup")}</SidebarGroupLabel>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton asChild isActive={isActive(pathname, "/admin", false)} tooltip={t("nav.platform")}>
                <Link href="/admin">
                  <Shield />
                  <span>{t("nav.platform")}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
      ) : null}
    </>
  );
}
