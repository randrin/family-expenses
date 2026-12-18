import { RequireFamily } from "@/components/auth/require-session";
import { LimitsPanel } from "@/components/family/limits-panel";

export default function LimitsPage() {
  return (
    <RequireFamily>
      <main className="flex flex-1 flex-col px-6 py-10">
        <LimitsPanel />
      </main>
    </RequireFamily>
  );
}
