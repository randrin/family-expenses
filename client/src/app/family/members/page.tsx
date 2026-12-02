import { RequireFamily } from "@/components/auth/require-session";
import { MembersPanel } from "@/components/family/members-panel";

export default function MembersPage() {
  return (
    <RequireFamily>
      <main className="flex flex-1 flex-col px-6 py-10">
        <MembersPanel />
      </main>
    </RequireFamily>
  );
}
