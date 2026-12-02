import type { ReactNode } from "react";
import { RequireAuth, RequireSuperAdmin } from "@/components/auth/require-session";
import { DashboardLayout } from "@/components/layout/dashboard.layout";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <DashboardLayout>
        <RequireSuperAdmin>{children}</RequireSuperAdmin>
      </DashboardLayout>
    </RequireAuth>
  );
}
