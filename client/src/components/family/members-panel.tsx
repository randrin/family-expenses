"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, Mail, RefreshCw, Trash2 } from "lucide-react";
import { useSession } from "next-auth/react";
import { useState } from "react";
import { apiErrorMessage } from "@/api/errors";
import type { MemberView } from "@/api/members";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import type { InvitationView } from "@/api/invitations";
import { PhoneField } from "@/components/family/phone-field";
import { useCurrentFamily } from "@/hooks/use-family";
import { useCreateInvitation, useDeleteInvitation, useInvitations, useRenewInvitation, useSendInvitation } from "@/hooks/use-invitations";
import { useCreateChild, useLeaveFamily, useMembers, useRemoveMember } from "@/hooks/use-members";
import { useLocale, useTranslator } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/translate";
import { formatPhone } from "@/lib/phone";
import { zodFieldErrors } from "@/lib/form-errors";
import { FAMILY_RELATIONS, childSchema, inviteSchema } from "@/schemas/members.schema";

const roleKey = {
  owner: "members.owner",
  member: "members.member",
  child: "members.child",
} as const satisfies Record<MemberView["role"], MessageKey>;

const relationKey = {
  spouse: "members.relation.spouse",
  son: "members.relation.son",
  daughter: "members.relation.daughter",
  brother: "members.relation.brother",
  sister: "members.relation.sister",
  father: "members.relation.father",
  mother: "members.relation.mother",
  grandfather: "members.relation.grandfather",
  grandmother: "members.relation.grandmother",
  grandson: "members.relation.grandson",
  granddaughter: "members.relation.granddaughter",
  uncle: "members.relation.uncle",
  aunt: "members.relation.aunt",
  cousin: "members.relation.cousin",
  other: "members.relation.other",
} as const satisfies Record<(typeof FAMILY_RELATIONS)[number], MessageKey>;

export function MembersPanel() {
  const family = useCurrentFamily();
  const members = useMembers();
  const leave = useLeaveFamily();
  const invitations = useInvitations();
  const { data: session } = useSession();
  const t = useTranslator();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [childOpen, setChildOpen] = useState(false);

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
        <h1 className="text-2xl font-semibold tracking-tight">{t("members.title")}</h1>
        {owner ? (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" className="self-start" onClick={() => setChildOpen(true)}>
              {t("members.addChild")}
            </Button>
            <Button type="button" className="self-start" onClick={() => setInviteOpen(true)}>
              <Mail />
              {t("members.invite")}
            </Button>
          </div>
        ) : null}
      </div>

      <MembersTable
        members={members.data.members}
        owner={owner}
        currentUserId={session?.user?.id}
        generalLabel={t("grid.general")}
      />

      {owner ? (
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold tracking-tight">{t("members.pending")}</h2>
          {invitations.isError ? (
            <p className="text-sm text-destructive">{t("members.loadError")}</p>
          ) : invitations.data && invitations.data.length > 0 ? (
            <InvitationsTable invitations={invitations.data} />
          ) : (
            <p className="text-sm text-muted-foreground">{t("members.pendingEmpty")}</p>
          )}
        </div>
      ) : null}

      <Button type="button" variant="outline" className="self-start" disabled={leave.isPending} onClick={() => leave.mutate()}>
        {leave.isPending ? t("members.leaving") : t("members.leave")}
      </Button>

      {owner ? (
        <Dialog open={childOpen} onOpenChange={setChildOpen}>
          <DialogContent className="gap-0 p-0 sm:max-w-md">
            <DialogHeader className="border-b px-6 py-5 pr-12">
              <DialogTitle>{t("members.addChild")}</DialogTitle>
              <DialogDescription>{t("members.childHint")}</DialogDescription>
            </DialogHeader>
            <ChildForm onDone={() => setChildOpen(false)} />
          </DialogContent>
        </Dialog>
      ) : null}

      {owner ? (
        <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
          <DialogContent className="gap-0 p-0 sm:max-w-md">
            <DialogHeader className="border-b px-6 py-5 pr-12">
              <DialogTitle>{t("members.invite")}</DialogTitle>
              <DialogDescription>{t("members.inviteHint")}</DialogDescription>
            </DialogHeader>
            <InviteForm country={current.country} onDone={() => setInviteOpen(false)} />
          </DialogContent>
        </Dialog>
      ) : null}
    </section>
  );
}

type SortState<Column extends string> = { column: Column; direction: "asc" | "desc" };

function nextSort<Column extends string>(current: SortState<Column> | null, column: Column): SortState<Column> {
  if (current?.column !== column) return { column, direction: "asc" };
  return { column, direction: current.direction === "asc" ? "desc" : "asc" };
}

function formatSentAt(value: string, locale: string) {
  const numberLocale = locale === "en" ? "en-GB" : "fr-FR";
  return new Intl.DateTimeFormat(numberLocale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function compareText(left: string, right: string, locale: string, direction: "asc" | "desc") {
  const collator = new Intl.Collator(locale === "en" ? "en" : "fr", { sensitivity: "base", numeric: true });
  const result = collator.compare(left, right);
  return direction === "asc" ? result : -result;
}

function memberName(member: MemberView) {
  return [member.lastName, member.firstName].filter(Boolean).join(" ");
}

function SortHeader<Column extends string>({
  label,
  column,
  sort,
  onSort,
}: {
  label: string;
  column: Column;
  sort: SortState<Column> | null;
  onSort: (column: Column) => void;
}) {
  const direction = sort?.column === column ? sort.direction : null;
  return (
    <th
      aria-sort={direction === "asc" ? "ascending" : direction === "desc" ? "descending" : "none"}
      className="h-12 px-4 text-left align-middle font-medium text-muted-foreground"
    >
      <button type="button" className="inline-flex items-center gap-1 hover:text-foreground" onClick={() => onSort(column)}>
        {label}
        {direction === "asc" ? <ArrowUp className="size-3.5" /> : direction === "desc" ? <ArrowDown className="size-3.5" /> : <ArrowUpDown className="size-3.5" />}
      </button>
    </th>
  );
}

type MemberColumn = "name" | "email" | "role" | "relation";

function MembersTable({
  members,
  owner,
  currentUserId,
  generalLabel,
}: {
  members: MemberView[];
  owner: boolean;
  currentUserId: string | undefined;
  generalLabel: string;
}) {
  const t = useTranslator();
  const { locale } = useLocale();
  const [sort, setSort] = useState<SortState<MemberColumn> | null>(null);
  const roleLabel = (role: MemberView["role"]) => t(roleKey[role]);
  const ordered = sort
    ? [...members].sort((left, right) => {
        const value = (member: MemberView) => {
          if (sort.column === "name") return memberName(member);
          if (sort.column === "email") return member.email ?? "";
          if (sort.column === "relation") return relationLabel(t, member.relation);
          return roleLabel(member.role);
        };
        return compareText(value(left), value(right), locale, sort.direction);
      })
    : members;

  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/50">
            <SortHeader label={t("categories.name")} column="name" sort={sort} onSort={(column) => setSort((current) => nextSort(current, column))} />
            <SortHeader label={t("auth.email")} column="email" sort={sort} onSort={(column) => setSort((current) => nextSort(current, column))} />
            <SortHeader label={t("members.role")} column="role" sort={sort} onSort={(column) => setSort((current) => nextSort(current, column))} />
            <SortHeader label={t("members.relation")} column="relation" sort={sort} onSort={(column) => setSort((current) => nextSort(current, column))} />
            {owner ? (
              <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">{t("members.actions")}</th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {ordered.map((member) => (
            <MemberRow key={member.userId} member={member} owner={owner} canRemove={owner && member.userId !== currentUserId} />
          ))}
          <tr className="border-b transition-colors last:border-b-0 hover:bg-muted/50">
            <td className="p-4 align-middle font-medium">{generalLabel}</td>
            <td className="p-4 align-middle text-muted-foreground">—</td>
            <td className="p-4 align-middle text-muted-foreground">—</td>
            <td className="p-4 align-middle text-muted-foreground">—</td>
            {owner ? <td className="p-4" /> : null}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

type InvitationColumn = "name" | "email" | "phone" | "relation" | "sentAt" | "status";

function InvitationsTable({ invitations }: { invitations: InvitationView[] }) {
  const t = useTranslator();
  const { locale } = useLocale();
  const [sort, setSort] = useState<SortState<InvitationColumn> | null>(null);
  const ordered = sort
    ? [...invitations].sort((left, right) => {
        if (sort.column === "sentAt") {
          const result = (left.sentAt ? Date.parse(left.sentAt) : 0) - (right.sentAt ? Date.parse(right.sentAt) : 0);
          return sort.direction === "asc" ? result : -result;
        }
        const value = (invitation: InvitationView) => {
          if (sort.column === "name") return `${invitation.lastName} ${invitation.firstName}`;
          if (sort.column === "email") return invitation.email;
          if (sort.column === "phone") return invitation.phone ?? "";
          if (sort.column === "relation") return relationLabel(t, invitation.relation);
          return invitation.status === "expired" ? t("members.expired") : t("members.waiting");
        };
        return compareText(value(left), value(right), locale, sort.direction);
      })
    : invitations;

  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/50">
            <SortHeader label={t("categories.name")} column="name" sort={sort} onSort={(column) => setSort((current) => nextSort(current, column))} />
            <SortHeader label={t("auth.email")} column="email" sort={sort} onSort={(column) => setSort((current) => nextSort(current, column))} />
            <SortHeader label={t("members.phone")} column="phone" sort={sort} onSort={(column) => setSort((current) => nextSort(current, column))} />
            <SortHeader label={t("members.relation")} column="relation" sort={sort} onSort={(column) => setSort((current) => nextSort(current, column))} />
            <SortHeader label={t("members.sentAt")} column="sentAt" sort={sort} onSort={(column) => setSort((current) => nextSort(current, column))} />
            <SortHeader label={t("members.status")} column="status" sort={sort} onSort={(column) => setSort((current) => nextSort(current, column))} />
            <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">{t("members.actions")}</th>
          </tr>
        </thead>
        <tbody>
          {ordered.map((invitation) => (
            <InvitationRow key={invitation.id} invitation={invitation} />
          ))}
        </tbody>
      </table>
    </div>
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
      <td className="p-4 align-middle text-muted-foreground">{member.email ?? t("members.noLogin")}</td>
      <td className="p-4 align-middle">{t(roleKey[member.role])}</td>
      <td className="p-4 align-middle text-muted-foreground">{relationLabel(t, member.relation)}</td>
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

function InvitationRow({ invitation }: { invitation: InvitationView }) {
  const t = useTranslator();
  const { locale } = useLocale();
  const renew = useRenewInvitation();
  const send = useSendInvitation();
  const remove = useDeleteInvitation();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const expired = invitation.status === "expired";
  const name = `${invitation.firstName} ${invitation.lastName}`;

  function closeRenew() {
    if (renew.isPending) return;
    setStep(0);
  }

  return (
    <tr className="border-b transition-colors last:border-b-0 hover:bg-muted/50">
      <td className="p-4 align-middle font-medium">{name}</td>
      <td className="p-4 align-middle text-muted-foreground">{invitation.email}</td>
      <td className="p-4 align-middle text-muted-foreground">{invitation.phone ?? "—"}</td>
      <td className="p-4 align-middle text-muted-foreground">{relationLabel(t, invitation.relation)}</td>
      <td className="p-4 align-middle text-muted-foreground">{invitation.sentAt ? formatSentAt(invitation.sentAt, locale) : "—"}</td>
      <td className="p-4 align-middle">{expired ? t("members.expired") : t("members.waiting")}</td>
      <td className="p-4 text-right align-middle">
        {expired ? (
          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8"
              aria-label={t("members.renew")}
              disabled={renew.isPending}
              onClick={() => setStep(1)}
            >
              <RefreshCw />
            </Button>
            <DeleteInvitationButton
              name={name}
              pending={remove.isPending}
              open={confirmingDelete}
              onOpenChange={setConfirmingDelete}
              onConfirm={() => remove.mutate(invitation.id, { onSuccess: () => setConfirmingDelete(false) })}
            />
            <Dialog open={step > 0} onOpenChange={(open) => { if (!open) closeRenew(); }}>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>{step === 2 ? t("members.renewConfirmAgain") : t("members.renewConfirmTitle")}</DialogTitle>
                  <DialogDescription>
                    {step === 2
                      ? t("members.renewConfirmAgainBody", { name })
                      : t("members.renewConfirmBody", { name })}
                  </DialogDescription>
                </DialogHeader>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={closeRenew} disabled={renew.isPending}>
                    {t("categories.cancel")}
                  </Button>
                  {step === 2 ? (
                    <Button
                      type="button"
                      disabled={renew.isPending}
                      onClick={() =>
                        renew.mutate(invitation.id, {
                          onSuccess: () => setStep(0),
                        })
                      }
                    >
                      <RefreshCw />
                      {t("members.confirm")}
                    </Button>
                  ) : (
                    <Button type="button" onClick={() => setStep(2)}>
                      {t("members.renewContinue")}
                    </Button>
                  )}
                </div>
              </DialogContent>
            </Dialog>
          </div>
        ) : (
          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8"
              aria-label={t("members.resend")}
              disabled={send.isPending}
              onClick={() => send.mutate(invitation.id)}
            >
              <Mail />
            </Button>
            <DeleteInvitationButton
              name={name}
              pending={remove.isPending}
              open={confirmingDelete}
              onOpenChange={setConfirmingDelete}
              onConfirm={() => remove.mutate(invitation.id, { onSuccess: () => setConfirmingDelete(false) })}
            />
          </div>
        )}
      </td>
    </tr>
  );
}

function DeleteInvitationButton({
  name,
  pending,
  open,
  onOpenChange,
  onConfirm,
}: {
  name: string;
  pending: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  const t = useTranslator();
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8 text-destructive hover:text-destructive"
        aria-label={t("members.deleteInvitation")}
        disabled={pending}
        onClick={() => onOpenChange(true)}
      >
        <Trash2 />
      </Button>
      <Dialog open={open} onOpenChange={(next) => { if (!pending) onOpenChange(next); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("members.deleteInvitation")}</DialogTitle>
            <DialogDescription>{t("members.deleteInvitationBody", { name })}</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
              {t("categories.cancel")}
            </Button>
            <Button type="button" variant="destructive" disabled={pending} onClick={onConfirm}>
              {t("members.confirm")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function ChildForm({ onDone }: { onDone: () => void }) {
  const t = useTranslator();
  const create = useCreateChild();
  const [errors, setErrors] = useState<Record<string, string>>({});

  function onSubmit(formData: FormData) {
    const parsed = childSchema.safeParse({
      firstName: formData.get("firstName"),
      lastName: formData.get("lastName"),
    });
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    create.mutate(parsed.data, { onSuccess: onDone });
  }

  return (
    <form action={onSubmit} className="flex flex-col gap-3 px-6 py-5">
      <Field label={t("auth.firstName")} name="firstName" required error={errors.firstName ? t(errors.firstName) : undefined} />
      <Field label={t("auth.lastName")} name="lastName" required error={errors.lastName ? t(errors.lastName) : undefined} />
      <div className="flex justify-end gap-2 border-t pt-4">
        <Button type="button" variant="outline" onClick={onDone}>
          {t("categories.cancel")}
        </Button>
        <Button type="submit" disabled={create.isPending}>
          {create.isPending ? t("family.saving") : t("members.addChild")}
        </Button>
      </div>
    </form>
  );
}

function InviteForm({ country, onDone }: { country: string; onDone: () => void }) {
  const t = useTranslator();
  const create = useCreateInvitation();
  const [errors, setErrors] = useState<Record<string, string>>({});

  function onSubmit(formData: FormData) {
    const parsed = inviteSchema.safeParse({
      lastName: formData.get("lastName"),
      firstName: formData.get("firstName"),
      email: formData.get("email"),
      relation: formData.get("relation") ?? "",
      phoneCountry: String(formData.get("phoneCountry") ?? "").toUpperCase(),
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
        relation: parsed.data.relation,
        phone: formatPhone(parsed.data.phoneCountry, parsed.data.phone),
      },
      { onSuccess: () => onDone() },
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
      <label className="flex flex-col gap-1 text-sm">
        {t("members.relation")}
        <select
          name="relation"
          defaultValue=""
          aria-invalid={errors.relation ? true : undefined}
          className={`h-9 rounded-md border bg-background px-2 ${errors.relation ? "border-destructive" : "border-input"}`}
        >
          <option value="">{t("members.relationPlaceholder")}</option>
          {FAMILY_RELATIONS.map((relation) => (
            <option key={relation} value={relation}>
              {t(relationKey[relation])}
            </option>
          ))}
        </select>
        {errors.relation ? <span className="text-destructive">{t(errors.relation)}</span> : null}
      </label>
      <PhoneField
        label={t("members.phone")}
        country={country}
        placeholder={t("members.phonePlaceholder")}
        error={errors.phone ? t(errors.phone) : undefined}
      />
      {create.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {t(apiErrorMessage(create.error))}
        </p>
      ) : null}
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

function relationLabel(t: (key: MessageKey) => string, relation: string | null) {
  if (!relation) return "—";
  const key = relationKey[relation as keyof typeof relationKey];
  return key ? t(key) : relation;
}
