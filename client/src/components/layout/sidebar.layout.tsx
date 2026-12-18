"use client";

import { Wallet } from "lucide-react";
import Link from "next/link";
import { signOut, useSession } from "next-auth/react";
import { AppNav } from "@/components/layout/app-nav";
import { NavUser } from "@/components/layout/nav-user";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarRail } from "@/components/ui/sidebar";
import { useCurrentFamily } from "@/hooks/use-family";
import { useTranslator } from "@/i18n/provider";

export function SidebarLayout() {
  const { data } = useSession();
  const family = useCurrentFamily();
  const t = useTranslator();
  const name = data?.user?.name || t("nav.accountFallback");
  const email = data?.user?.email || "";
  const initials = name.slice(0, 2).toLocaleUpperCase("fr");

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/family">
                <span className="flex size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                  <Wallet className="size-4" />
                </span>
                <span className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">{t("app.name")}</span>
                  <span className="truncate text-xs">{t("nav.group")}</span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <AppNav />
      </SidebarContent>
      <SidebarFooter>
        <NavUser
          user={{ name, email, initials }}
          householdName={family.data?.name}
          onLogout={() => {
            void signOut({ callbackUrl: "/auth/signin" });
          }}
        />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
