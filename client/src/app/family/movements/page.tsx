import { RequireFamily } from "@/components/auth/require-session";
import { MovementsPanel } from "@/components/family/movements-panel";
import { RecurrencesPanel } from "@/components/family/recurrences-panel";

export default function MovementsPage() {
  return (
    <RequireFamily>
      <main className="flex flex-1 flex-col gap-10 px-6 py-10">
        <MovementsPanel />
        <RecurrencesPanel />
      </main>
    </RequireFamily>
  );
}
