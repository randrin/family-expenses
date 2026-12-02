import { en } from "@/locales/en";
import { fr, type MessageKey } from "@/locales/fr";

export type Locale = "fr" | "en";
export type { MessageKey };

const catalogs: Record<Locale, Record<MessageKey, string>> = { fr, en };

const apiMessages: Record<string, MessageKey> = {
  "Invalid credentials": "validation.invalidCredentials",
  "Email or display name already used": "error.emailTaken",
  "Category name already used": "error.categoryTaken",
  "Category still has movements": "error.categoryHasMovements",
  "Category still has subcategories": "error.categoryHasChildren",
  "Only a top-level category can have subcategories": "error.subcategoryParent",
  "Subcategory follows its parent": "error.subcategoryFollows",
  "Color is required": "validation.color",
  "No active family": "error.noFamily",
  "Owner role required": "error.ownerRequired",
  "Sole owner cannot leave": "error.soleOwner",
  "Already in a family": "error.alreadyInFamily",
  "Already a member": "error.alreadyMember",
  "Invitation already sent": "error.invitationSent",
  "Invitation is no longer available": "error.invitationClosed",
  "Invitation has expired": "error.invitationExpired",
  "Invitation email does not match": "error.invitationEmail",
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
