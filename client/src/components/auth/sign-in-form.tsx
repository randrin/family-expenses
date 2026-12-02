"use client";

import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { useTranslator } from "@/i18n/provider";
import { zodFieldErrors } from "@/lib/form-errors";
import { signInSchema } from "@/schemas/auth.schema";

export function SignInForm() {
  const router = useRouter();
  const invitationToken = useSearchParams().get("invitation") ?? undefined;
  const t = useTranslator();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const parsed = signInSchema.safeParse({
      email: formData.get("email"),
      password: formData.get("password"),
    });
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }
    setErrors({});

    setPending(true);
    const result = await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirect: false,
    });
    setPending(false);

    if (!result || result.error) {
      setErrors({ password: "validation.invalidCredentials" });
      return;
    }

    if (invitationToken) {
      router.push(`/invite/${invitationToken}`);
      return;
    }
    router.push("/family");
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex w-full flex-col gap-3">
      <Field
        label={t("auth.email")}
        name="email"
        type="email"
        autoComplete="email"
        placeholder={t("auth.emailPlaceholder")}
        error={errors.email ? t(errors.email) : undefined}
      />
      <Field
        label={t("auth.password")}
        name="password"
        type="password"
        autoComplete="current-password"
        placeholder={t("auth.passwordPlaceholder")}
        error={errors.password ? t(errors.password) : undefined}
      />
      <Button type="submit" disabled={pending} className="mt-1 w-full">
        {pending ? t("auth.signingIn") : t("auth.submitSignIn")}
      </Button>
      <p className="text-sm text-muted-foreground">
        {t("auth.noAccount")}{" "}
        <Link
          href={invitationToken ? `/auth/signup?invitation=${invitationToken}` : "/auth/signup"}
          className="text-foreground underline"
        >
          {t("home.signUp")}
        </Link>
      </p>
    </form>
  );
}
