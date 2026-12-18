"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Preferences } from "@/components/preferences";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useTranslator } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/translate";

const titles: Record<string, MessageKey> = {
  "/family": "nav.home",
  "/family/new": "nav.newFamily",
  "/family/join": "nav.joinFamily",
  "/family/members": "nav.members",
  "/family/categories": "nav.categories",
  "/family/charts": "nav.charts",
  "/family/movements": "nav.movements",
};

export function HeaderLayout() {
  const pathname = usePathname();
  const t = useTranslator();
  const title = t(titles[pathname] ?? "nav.home");

  return (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
      <div className="flex items-center gap-2 px-4">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem className="hidden md:block">
              <BreadcrumbLink asChild>
                <Link href="/family">{t("app.name")}</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator className="hidden md:block" />
            <BreadcrumbItem>
              <BreadcrumbPage>{title}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div className="ml-auto flex items-center gap-2 px-4">
        <Preferences />
      </div>
    </header>
  );
}
