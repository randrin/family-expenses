import { RequireFamily } from "@/components/auth/require-session";
import { FamilySettingsPanel } from "@/components/family/family-settings-panel";

export default function FamilySettingsPage() {
  return (
    <RequireFamily>
      <main className="flex flex-1 flex-col px-6 py-10">
        <FamilySettingsPanel />
      </main>
    </RequireFamily>
  );
}
