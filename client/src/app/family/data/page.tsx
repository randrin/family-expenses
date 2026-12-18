import { RequireFamily } from "@/components/auth/require-session";
import { DataPanel } from "@/components/family/data-panel";

export default function DataPage() {
  return (
    <RequireFamily>
      <main className="flex flex-1 flex-col px-6 py-10">
        <DataPanel />
      </main>
    </RequireFamily>
  );
}
