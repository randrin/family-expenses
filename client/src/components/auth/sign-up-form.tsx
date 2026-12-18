"use client";

import Link from "next/link";
import { signIn, useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { api } from "@/api/client";
import { apiErrorMessage } from "@/api/errors";
import { acceptInvitation } from "@/api/invitations";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { useInvitation } from "@/hooks/use-invitations";
import { useTranslator } from "@/i18n/provider";
import { zodFieldErrors } from "@/lib/form-errors";
import { signUpSchema } from "@/schemas/auth.schema";

export function SignUpForm() {
  const router = useRouter();
  const invitationToken = useSearchParams().get("invitation") ?? undefined;
  const { update } = useSession();
  const t = useTranslator();
  const invitation = useInvitation(invitationToken ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const locked = invitation.data?.status === "pending" ? invitation.data : null;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const parsed = signUpSchema.safeParse({
      firstName: formData.get("firstName"),
      lastName: formData.get("lastName"),
      displayName: formData.get("displayName"),
      email: formData.get("email"),
      password: formData.get("password"),
      confirmPassword: formData.get("confirmPassword"),
    });
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }

    setErrors({});
    setPending(true);
    let signedIn = false;
    try {
      await api.post("/auth/register", {
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName,
        displayName: parsed.data.displayName,
        email: parsed.data.email,
        password: parsed.data.password,
      });
      const result = await signIn("credentials", {
        email: parsed.data.email,
        password: parsed.data.password,
        redirect: false,
      });
      if (!result || result.error) {
        toast.error(t("auth.createdButLoginFailed"));
        router.push(invitationToken ? `/auth/signin?invitation=${invitationToken}` : "/auth/signin");
        return;
      }
      signedIn = true;
      if (invitationToken) {
        const accepted = await acceptInvitation(invitationToken);
        await update({
          accessToken: accepted.accessToken,
          familyId: accepted.user.familyId,
          role: accepted.user.role,
        });
        router.push("/family");
        return;
      }
      router.push("/family");
    } catch (error) {
      toast.error(t(apiErrorMessage(error)));
      if (signedIn && invitationToken) router.push(`/invite/${invitationToken}`);
    } finally {
      setPending(false);
    }
  }

  if (invitationToken && invitation.isPending) {
    return <p className="text-sm text-muted-foreground">{t("invite.loading")}</p>;
  }
  if (invitationToken && (invitation.isError || !invitation.data)) {
    return <p className="text-sm text-destructive">{t("invite.missing")}</p>;
  }
  if (invitationToken && invitation.data && invitation.data.status !== "pending") {
    const closed = invitation.data.status;
    return (
      <p className={`text-sm ${closed === "revoked" ? "text-destructive" : "text-muted-foreground"}`}>
        {t(closed === "expired" ? "invite.expired" : closed === "revoked" ? "invite.revoked" : "invite.accepted")}
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex w-full flex-col gap-3">
      {locked ? <p className="text-sm text-muted-foreground">{t("auth.invitationHint")}</p> : null}
      <Field
        label={t("auth.firstName")}
        name="firstName"
        autoComplete="given-name"
        placeholder={t("auth.firstNamePlaceholder")}
        defaultValue={locked?.firstName}
        error={errors.firstName ? t(errors.firstName) : undefined}
      />
      <Field
        label={t("auth.lastName")}
        name="lastName"
        autoComplete="family-name"
        placeholder={t("auth.lastNamePlaceholder")}
        defaultValue={locked?.lastName}
        error={errors.lastName ? t(errors.lastName) : undefined}
      />
      <Field
        label={t("auth.displayName")}
        name="displayName"
        autoComplete="username"
        placeholder={t("auth.displayNamePlaceholder")}
        error={errors.displayName ? t(errors.displayName) : undefined}
      />
      <Field
        label={t("auth.email")}
        name="email"
        type="email"
        autoComplete="email"
        placeholder={t("auth.emailPlaceholder")}
        defaultValue={locked?.email}
        readOnly={Boolean(locked)}
        error={errors.email ? t(errors.email) : undefined}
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
      <Button type="submit" disabled={pending} className="mt-1 w-full">
        {pending ? t("auth.creating") : t("auth.createAccount")}
      </Button>
      <p className="text-sm text-muted-foreground">
        {t("auth.hasAccount")}{" "}
        <Link
          href={invitationToken ? `/auth/signin?invitation=${invitationToken}` : "/auth/signin"}
          className="text-foreground underline"
        >
          {t("home.signIn")}
        </Link>
      </p>
    </form>
  );
}
