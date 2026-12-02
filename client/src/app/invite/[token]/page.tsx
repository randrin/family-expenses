import { AcceptInvitation } from "@/components/family/accept-invitation";
import { FormShell } from "@/components/ui/field";

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <FormShell titleKey="invite.title" preferences>
      <AcceptInvitation token={token} />
    </FormShell>
  );
}
