"use client";

import Link from "next/link";
import { signOut, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useAcceptInvitation, useInvitation } from "@/hooks/use-invitations";
import { useTranslator } from "@/i18n/provider";

export function AcceptInvitation({ token }: { token: string }) {
  const t = useTranslator();
  const router = useRouter();
  const { data: session, status } = useSession();
  const invitation = useInvitation(token);
  const accept = useAcceptInvitation(token);

  if (invitation.isPending || status === "loading") {
    return <p className="text-sm text-muted-foreground">{t("invite.loading")}</p>;
  }
  if (invitation.isError || !invitation.data) {
    return <p className="text-sm text-destructive">{t("invite.missing")}</p>;
  }

  const preview = invitation.data;
  if (preview.status === "expired") {
    return <p className="text-sm text-muted-foreground">{t("invite.expired")}</p>;
  }
  if (preview.status === "accepted") {
    return <p className="text-sm text-muted-foreground">{t("invite.accepted")}</p>;
  }

  const name = `${preview.firstName} ${preview.lastName}`;
  const signedIn = status === "authenticated";
  const sameEmail = session?.user?.email?.toLowerCase() === preview.email;

  return (
    <div className="flex w-full max-w-sm flex-col gap-4 text-sm">
      <p>{t("invite.intro", { name, family: preview.familyName })}</p>
      {signedIn && sameEmail ? (
        <Button type="button" disabled={accept.isPending} onClick={() => accept.mutate()}>
          {accept.isPending ? t("invite.joining") : t("invite.join")}
        </Button>
      ) : null}
      {signedIn && !sameEmail ? (
        <div className="flex flex-col gap-3">
          <p className="text-muted-foreground">{t("invite.mismatch", { email: preview.email })}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              void signOut({ redirect: false }).then(() => router.push(`/auth/signin?invitation=${token}`));
            }}
          >
            {t("invite.switchAccount")}
          </Button>
        </div>
      ) : null}
      {signedIn ? null : (
        <div className="flex flex-col gap-3">
          <Button asChild>
            <Link href={`/auth/signup?invitation=${token}`}>{t("invite.createAccount")}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`/auth/signin?invitation=${token}`}>{t("invite.signIn")}</Link>
          </Button>
        </div>
      )}
    </div>
  );
}
