"use client";

import { Mail, Trash2 } from "lucide-react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useState } from "react";
import type { MemberView } from "@/api/members";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import type { InvitationView } from "@/api/invitations";
import { useCurrentFamily } from "@/hooks/use-family";
import { useCreateInvitation, useInvitations } from "@/hooks/use-invitations";
import { useLeaveFamily, useMembers, useRemoveMember } from "@/hooks/use-members";
import { useTranslator } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/translate";
import { zodFieldErrors } from "@/lib/form-errors";
import { inviteSchema } from "@/schemas/members.schema";

export function MembersPanel() {
  const family = useCurrentFamily();
  const members = useMembers();
  const leave = useLeaveFamily();
  const invitations = useInvitations();
  const { data: session } = useSession();
  const t = useTranslator();
  const [inviteOpen, setInviteOpen] = useState(false);

  if (family.isPending || members.isPending) {
    return <p className="text-sm text-muted-foreground">{t("family.loading")}</p>;
  }
  if (family.isError || !family.data || members.isError || !members.data) {
    return <p className="text-sm text-destructive">{t("members.loadError")}</p>;
  }

  const current = family.data;
  const owner = current.role === "owner";

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">{t("members.title")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("family.shareCode")} <span className="font-mono text-foreground">{current.code}</span>
          </p>
          <Link href="/family" className="text-sm underline">
            {t("members.back")}
          </Link>
        </div>
        {owner ? (
          <Button type="button" className="self-start" onClick={() => setInviteOpen(true)}>
            <Mail />
            {t("members.invite")}
          </Button>
        ) : null}
      </div>

      <div className="overflow-x-auto rounded-md border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">{t("categories.name")}</th>
              <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">{t("auth.email")}</th>
              <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">{t("members.role")}</th>
              {owner ? (
                <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">{t("members.actions")}</th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {members.data.members.map((member) => (
              <MemberRow
                key={member.userId}
                member={member}
                owner={owner}
                canRemove={owner && member.userId !== session?.user?.id}
              />
            ))}
            <tr className="border-b transition-colors last:border-b-0 hover:bg-muted/50">
              <td className="p-4 align-middle font-medium">{t("grid.general")}</td>
              <td className="p-4 align-middle text-muted-foreground">—</td>
              <td className="p-4 align-middle text-muted-foreground">—</td>
              {owner ? <td className="p-4" /> : null}
            </tr>
          </tbody>
        </table>
      </div>

      {owner ? (
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold tracking-tight">{t("members.pending")}</h2>
          {invitations.isError ? (
            <p className="text-sm text-destructive">{t("members.loadError")}</p>
          ) : invitations.data && invitations.data.length > 0 ? (
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">{t("categories.name")}</th>
                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">{t("auth.email")}</th>
                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">{t("members.phone")}</th>
                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">{t("members.status")}</th>
                    <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">{t("members.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {invitations.data.map((invitation) => (
                    <InvitationRow key={invitation.id} invitation={invitation} familyName={current.name} />
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t("members.pendingEmpty")}</p>
          )}
        </div>
      ) : null}

      <Button type="button" variant="outline" className="self-start" disabled={leave.isPending} onClick={() => leave.mutate()}>
        {leave.isPending ? t("members.leaving") : t("members.leave")}
      </Button>

      {owner ? (
        <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
          <DialogContent className="gap-0 p-0 sm:max-w-md">
            <DialogHeader className="border-b px-6 py-5 pr-12">
              <DialogTitle>{t("members.invite")}</DialogTitle>
              <DialogDescription>{t("members.inviteHint")}</DialogDescription>
            </DialogHeader>
            <InviteForm familyName={current.name} onDone={() => setInviteOpen(false)} />
          </DialogContent>
        </Dialog>
      ) : null}
    </section>
  );
}

function MemberRow({
  member,
  owner,
  canRemove,
}: {
  member: MemberView;
  owner: boolean;
  canRemove: boolean;
}) {
  const remove = useRemoveMember();
  const t = useTranslator();
  const [confirming, setConfirming] = useState(false);

  return (
    <tr className="border-b transition-colors last:border-b-0 hover:bg-muted/50">
      <td className="p-4 align-middle font-medium">{[member.lastName, member.firstName].filter(Boolean).join(" ")}</td>
      <td className="p-4 align-middle text-muted-foreground">{member.email}</td>
      <td className="p-4 align-middle">{t(member.role === "owner" ? "members.owner" : "members.member")}</td>
      {owner ? (
        <td className="p-4 align-middle">
          {canRemove ? (
            confirming ? (
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setConfirming(false)}>
                  {t("categories.cancel")}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(member.userId)}
                >
                  {t("members.confirm")}
                </Button>
              </div>
            ) : (
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8 text-destructive hover:text-destructive"
                  aria-label={t("members.remove")}
                  disabled={remove.isPending}
                  onClick={() => setConfirming(true)}
                >
                  <Trash2 />
                </Button>
              </div>
            )
          ) : null}
        </td>
      ) : null}
    </tr>
  );
}

function InvitationRow({ invitation, familyName }: { invitation: InvitationView; familyName: string }) {
  const t = useTranslator();
  const expired = invitation.status === "expired";
  return (
    <tr className="border-b transition-colors last:border-b-0 hover:bg-muted/50">
      <td className="p-4 align-middle font-medium">
        {invitation.firstName} {invitation.lastName}
      </td>
      <td className="p-4 align-middle text-muted-foreground">{invitation.email}</td>
      <td className="p-4 align-middle text-muted-foreground">{invitation.phone ?? "—"}</td>
      <td className="p-4 align-middle">{expired ? t("members.expired") : t("members.waiting")}</td>
      <td className="p-4 text-right align-middle">
        {expired ? null : (
          <Button type="button" variant="outline" size="sm" onClick={() => openInvitationMail(t, invitation, familyName)}>
            {t("members.resend")}
          </Button>
        )}
      </td>
    </tr>
  );
}

function InviteForm({ familyName, onDone }: { familyName: string; onDone: () => void }) {
  const t = useTranslator();
  const create = useCreateInvitation();
  const [errors, setErrors] = useState<Record<string, string>>({});

  function onSubmit(formData: FormData) {
    const parsed = inviteSchema.safeParse({
      lastName: formData.get("lastName"),
      firstName: formData.get("firstName"),
      email: formData.get("email"),
      phone: formData.get("phone") ?? "",
    });
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    create.mutate(
      {
        lastName: parsed.data.lastName,
        firstName: parsed.data.firstName,
        email: parsed.data.email,
        phone: parsed.data.phone === "" ? null : parsed.data.phone,
      },
      {
        onSuccess: (invitation) => {
          openInvitationMail(t, invitation, familyName);
          onDone();
        },
      },
    );
  }

  return (
    <form action={onSubmit} className="flex flex-col gap-3 px-6 py-5">
      <Field
        label={t("auth.lastName")}
        name="lastName"
        autoComplete="off"
        placeholder={t("auth.lastNamePlaceholder")}
        error={errors.lastName ? t(errors.lastName) : undefined}
      />
      <Field
        label={t("auth.firstName")}
        name="firstName"
        autoComplete="off"
        placeholder={t("auth.firstNamePlaceholder")}
        error={errors.firstName ? t(errors.firstName) : undefined}
      />
      <Field
        label={t("auth.email")}
        name="email"
        type="email"
        autoComplete="off"
        placeholder={t("auth.emailPlaceholder")}
        error={errors.email ? t(errors.email) : undefined}
      />
      <Field
        label={t("members.phone")}
        name="phone"
        type="tel"
        autoComplete="off"
        placeholder={t("members.phonePlaceholder")}
        error={errors.phone ? t(errors.phone) : undefined}
      />
      <div className="flex justify-end gap-2 border-t pt-4">
        <Button type="button" variant="outline" onClick={onDone}>
          {t("categories.cancel")}
        </Button>
        <Button type="submit" disabled={create.isPending}>
          {create.isPending ? t("members.sending") : t("members.send")}
        </Button>
      </div>
    </form>
  );
}

function openInvitationMail(
  t: (key: MessageKey, values?: Record<string, string | number>) => string,
  invitation: Pick<InvitationView, "email" | "acceptUrl">,
  familyName: string,
) {
  const subject = encodeURIComponent(t("members.mailSubject"));
  const body = encodeURIComponent(t("members.mailBody", { family: familyName, link: invitation.acceptUrl }));
  window.location.href = `mailto:${invitation.email}?subject=${subject}&body=${body}`;
}
