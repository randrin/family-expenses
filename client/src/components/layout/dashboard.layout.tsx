"use client";

import type { ReactNode } from "react";
import { LimitAlerts } from "@/components/family/limit-alerts";
import { FooterLayout } from "@/components/layout/footer.layout";
import { HeaderLayout } from "@/components/layout/header.layout";
import { SidebarLayout } from "@/components/layout/sidebar.layout";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

export function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <SidebarProvider>
      <SidebarLayout />
      <SidebarInset className="flex h-svh min-h-0 flex-col overflow-hidden">
        <HeaderLayout />
        <div className="flex min-h-0 flex-1 flex-col overflow-auto">
          <LimitAlerts />
          {children}
        </div>
        <FooterLayout />
      </SidebarInset>
    </SidebarProvider>
  );
}
