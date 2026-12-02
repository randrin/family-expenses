import { RequireNoFamily } from "@/components/auth/require-session";
import { JoinFamilyForm } from "@/components/family/join-family-form";
import { FormShell } from "@/components/ui/field";

export default function JoinFamilyPage() {
  return (
    <RequireNoFamily>
      <FormShell titleKey="family.joinTitle">
        <JoinFamilyForm />
      </FormShell>
    </RequireNoFamily>
  );
}
