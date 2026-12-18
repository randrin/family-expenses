"use client";

import { Button } from "@/components/ui/button";
import { useAdminFamilies, useAdminUsers, useUpdatePlatformRole } from "@/hooks/use-admin";
import { useLocale, useTranslator } from "@/i18n/provider";
import { countryLabel } from "@/lib/iso";
import { useSession } from "next-auth/react";

function personName(person: { firstName: string; lastName: string }) {
  return [person.lastName, person.firstName].filter(Boolean).join(" ");
}

export function PlatformPanel() {
  const t = useTranslator();
  const { locale } = useLocale();
  const { data: session } = useSession();
  const families = useAdminFamilies();
  const users = useAdminUsers();
  const updateRole = useUpdatePlatformRole();

  if (families.isPending || users.isPending) {
    return <p className="text-sm text-muted-foreground">{t("family.loading")}</p>;
  }
  if (families.isError || users.isError || !families.data || !users.data) {
    return <p className="text-sm text-destructive">{t("admin.loadError")}</p>;
  }

  return (
    <section className="flex w-full flex-col gap-10">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("admin.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("admin.intro")}</p>
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold tracking-tight">{t("admin.households")}</h2>
        {families.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("admin.emptyHouseholds")}</p>
        ) : (
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">{t("family.name")}</th>
                  <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">{t("admin.owner")}</th>
                  <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">{t("family.country")}</th>
                  <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">{t("family.currency")}</th>
                  <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">{t("family.code")}</th>
                  <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">{t("nav.members")}</th>
                </tr>
              </thead>
              <tbody>
                {families.data.map((family) => (
                  <tr key={family.id} className="border-b transition-colors last:border-b-0 hover:bg-muted/50">
                    <td className="p-4 align-middle font-medium">{family.name}</td>
                    <td className="p-4 align-middle">
                      {family.owner ? (
                        <span className="flex flex-col">
                          <span>{personName(family.owner)}</span>
                          <span className="text-muted-foreground">{family.owner.email}</span>
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="p-4 align-middle">{countryLabel(family.country, locale)}</td>
                    <td className="p-4 align-middle">{family.currency}</td>
                    <td className="p-4 align-middle font-mono">{family.code}</td>
                    <td className="p-4 text-right align-middle">{family.memberCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold tracking-tight">{t("admin.users")}</h2>
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">{t("categories.name")}</th>
                <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">{t("auth.email")}</th>
                <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">{t("nav.home")}</th>
                <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">{t("admin.platformRole")}</th>
                <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">{t("members.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {users.data.map((user) => {
                const superAdmin = user.platformRole === "super-admin";
                const self = user.id === session?.user?.id;
                return (
                  <tr key={user.id} className="border-b transition-colors last:border-b-0 hover:bg-muted/50">
                    <td className="p-4 align-middle font-medium">{personName(user)}</td>
                    <td className="p-4 align-middle text-muted-foreground">{user.email}</td>
                    <td className="p-4 align-middle">{user.familyName ?? t("admin.noFamily")}</td>
                    <td className="p-4 align-middle">{t(superAdmin ? "admin.superAdmin" : "admin.user")}</td>
                    <td className="p-4 text-right align-middle">
                      {self ? null : (
                        <Button
                          type="button"
                          variant={superAdmin ? "outline" : "default"}
                          size="sm"
                          disabled={updateRole.isPending}
                          onClick={() =>
                            updateRole.mutate({ userId: user.id, platformRole: superAdmin ? "user" : "super-admin" })
                          }
                        >
                          {t(superAdmin ? "admin.revoke" : "admin.grant")}
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
