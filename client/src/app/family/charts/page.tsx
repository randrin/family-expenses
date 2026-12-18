import { RequireFamily } from "@/components/auth/require-session";
import { LedgerChartsPanel } from "@/components/family/ledger-charts-panel";

export default function ChartsPage() {
  return (
    <RequireFamily>
      <main className="flex flex-1 flex-col px-6 py-10">
        <LedgerChartsPanel />
      </main>
    </RequireFamily>
  );
}
