"use client";

import { signIn, signOut, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { apiErrorDetails } from "@/api/errors";
import { registerFromInvitation } from "@/api/invitations";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { useAcceptInvitation, useInvitation } from "@/hooks/use-invitations";
import { useTranslator } from "@/i18n/provider";
import { zodFieldErrors } from "@/lib/form-errors";
import { invitationAccountSchema } from "@/schemas/auth.schema";

export function AcceptInvitation({ token }: { token: string }) {
  const t = useTranslator();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session, status } = useSession();
  const invitation = useInvitation(token);
  const accept = useAcceptInvitation(token);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [existingFamily, setExistingFamily] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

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
  if (preview.status === "revoked") {
    return <p className="text-sm text-destructive">{t("invite.revoked")}</p>;
  }

  const signedIn = status === "authenticated";
  const sameEmail = session?.user?.email?.toLowerCase() === preview.email;

  async function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const parsed = invitationAccountSchema.safeParse({
      firstName: formData.get("firstName"),
      lastName: formData.get("lastName"),
      password: formData.get("password"),
      confirmPassword: formData.get("confirmPassword"),
    });
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }

    setErrors({});
    setFormError(null);
    setExistingFamily(null);
    setPending(true);
    try {
      await registerFromInvitation(token, {
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName,
        password: parsed.data.password,
      });
      if (signedIn) await signOut({ redirect: false });
      const result = await signIn("credentials", {
        email: preview.email,
        password: parsed.data.password,
        redirect: false,
      });
      if (!result || result.error) {
        toast.error(t("auth.createdButLoginFailed"));
        router.push(`/auth/signin?invitation=${token}`);
        return;
      }
      await queryClient.clear();
      router.push("/family");
      router.refresh();
    } catch (error) {
      const details = apiErrorDetails(error);
      setFormError(details.message);
      setExistingFamily(details.familyName ?? null);
    } finally {
      setPending(false);
    }
  }

  function goToSignIn() {
    const href = `/auth/signin?invitation=${token}`;
    if (signedIn && !sameEmail) {
      void signOut({ redirect: false }).then(() => router.push(href));
      return;
    }
    router.push(href);
  }

  return (
    <div className="flex w-full flex-col gap-4 text-sm">
      {signedIn && sameEmail ? (
        <>
          <Button type="button" disabled={accept.isPending} onClick={() => accept.mutate()}>
            {accept.isPending ? t("invite.joining") : t("invite.join")}
          </Button>
          <Button asChild variant="outline">
            <Link href="/">{t("invite.home")}</Link>
          </Button>
        </>
      ) : (
        <form onSubmit={onCreate} noValidate className="flex flex-col gap-3">
          <p className="text-muted-foreground">{t("invite.accountHint")}</p>
          {signedIn && !sameEmail ? <p className="text-muted-foreground">{t("invite.mismatch", { email: preview.email })}</p> : null}
          <Field
            label={t("auth.firstName")}
            name="firstName"
            autoComplete="given-name"
            placeholder={t("auth.firstNamePlaceholder")}
            defaultValue={preview.firstName}
            error={errors.firstName ? t(errors.firstName) : undefined}
          />
          <Field
            label={t("auth.lastName")}
            name="lastName"
            autoComplete="family-name"
            placeholder={t("auth.lastNamePlaceholder")}
            defaultValue={preview.lastName}
            error={errors.lastName ? t(errors.lastName) : undefined}
          />
          <Field
            label={t("auth.email")}
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={preview.email}
            readOnly
          />
          <Field
            label={t("auth.password")}
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder={t("auth.passwordHint")}
            error={errors.password ? t(errors.password) : undefined}
          />
          <Field
            label={t("auth.confirm")}
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            placeholder={t("auth.confirmPlaceholder")}
            error={errors.confirmPassword ? t(errors.confirmPassword) : undefined}
          />
          {formError ? (
            <p className="text-destructive">
              {formError === "Already in a family" && existingFamily
                ? t("error.alreadyInFamilyNamed", { family: existingFamily })
                : t(formError)}
            </p>
          ) : null}
          <Button type="submit" disabled={pending}>
            {pending ? t("auth.creating") : t("invite.createAccount")}
          </Button>
          <button type="button" className="text-left text-muted-foreground underline" onClick={goToSignIn}>
            {t("invite.signIn")}
          </button>
          <Button asChild variant="outline">
            <Link href="/">{t("invite.home")}</Link>
          </Button>
        </form>
      )}
    </div>
  );
}
