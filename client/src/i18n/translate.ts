import { en } from "@/locales/en";
import { fr, type MessageKey } from "@/locales/fr";

export type Locale = "fr" | "en";
export type { MessageKey };

const catalogs: Record<Locale, Record<MessageKey, string>> = { fr, en };

const apiMessages: Record<string, MessageKey> = {
  "Invalid credentials": "validation.invalidCredentials",
  "Email or display name already used": "error.emailTaken",
  "Account already exists": "error.accountExists",
  "Category name already used": "error.categoryTaken",
  "Category still has movements": "error.categoryHasMovements",
  "Category still has subcategories": "error.categoryHasChildren",
  "Only a top-level category can have subcategories": "error.subcategoryParent",
  "Only a subcategory can be placed": "error.layoutChild",
  "Only a subcategory can receive an amount": "error.amountChild",
  "Only your own row can receive an amount": "error.ownRow",
  "Date is in the future": "error.futureDate",
  "Date is invalid": "error.invalidDate",
  "Amount is invalid": "error.amountInvalid",
  "Assignee is invalid": "validation.member",
  "Movement is already void": "error.movementVoid",
  "Only the author or an administrator can cancel this movement": "error.voidForbidden",
  "Category layout is duplicated": "error.layoutDuplicate",
  "This member is not part of the household.": "error.assignee",
  "Subcategory follows its parent": "error.subcategoryFollows",
  "Group does not match the direction": "error.groupMismatch",
  "Group is required": "validation.groupRequired",
  "Category still has recurrences": "error.categoryHasRecurrences",
  "End month is before the start month": "error.monthRange",
  "Workbook is invalid": "error.workbook",
  "Assignee is not mapped": "error.assigneeMap",
  "Year is invalid": "error.yearInvalid",
  "Month is invalid": "error.monthInvalid",
  "Limit is only for an outflow": "error.limitOutflow",
  "Limit already exists": "error.limitExists",
  "Color is required": "validation.color",
  "No active family": "error.noFamily",
  "Owner role required": "error.ownerRequired",
  "Sole owner cannot leave": "error.soleOwner",
  "Already in a family": "error.alreadyInFamily",
  "Already a member": "error.alreadyMember",
  "Already belongs to a household": "error.alreadyInHousehold",
  "Invitation already sent": "error.invitationSent",
  "Invitation is no longer available": "error.invitationClosed",
  "Invitation was withdrawn": "invite.revoked",
  "Invitation has expired": "error.invitationExpired",
  "Invitation is still valid": "error.invitationStillValid",
  "Invitation email does not match": "error.invitationEmail",
  "Email is not configured": "error.emailNotConfigured",
  "Invitation email could not be sent": "error.invitationEmailFailed",
  "Currency is frozen": "error.currencyFrozen",
  "Could not allocate a family code": "error.codeAllocate",
  "Super admin role required": "error.superAdminRequired",
  "Last super admin cannot be removed": "error.lastSuperAdmin",
};

export function translate(key: string, locale: Locale, values?: Record<string, string | number>): string {
  const messageKey = (apiMessages[key] ?? key) as MessageKey;
  const message = catalogs[locale][messageKey] ?? catalogs.fr[messageKey] ?? key;
  if (!values) return message;
  return message.replace(/\{([A-Za-z0-9_]+)\}/g, (token, name: string) =>
    values[name] === undefined ? token : String(values[name]),
  );
}

export const LOCALE_COOKIE = "fe-locale";

export function parseLocale(value: string | undefined): Locale {
  return value === "en" ? "en" : "fr";
}
