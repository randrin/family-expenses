import type { ReactNode } from "react";
import { RequireAuth } from "@/components/auth/require-session";
import { DashboardLayout } from "@/components/layout/dashboard.layout";

export default function FamilySectionLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <DashboardLayout>{children}</DashboardLayout>
    </RequireAuth>
  );
}
