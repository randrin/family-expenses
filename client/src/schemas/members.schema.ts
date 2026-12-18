import { z } from "zod";

export const FAMILY_RELATIONS = [
  "spouse",
  "son",
  "daughter",
  "brother",
  "sister",
  "father",
  "mother",
  "grandfather",
  "grandmother",
  "grandson",
  "granddaughter",
  "uncle",
  "aunt",
  "cousin",
  "other",
] as const;

const nationalPhone = z
  .string()
  .trim()
  .refine((value) => value === "" || /^[\d\s().-]{4,20}$/.test(value), "validation.phone");

export const childSchema = z.object({
  lastName: z.string().trim().min(1, "validation.lastNameRequired"),
  firstName: z.string().trim().min(1, "validation.firstNameRequired"),
});

export const inviteSchema = z.object({
  lastName: z.string().trim().min(1, "validation.lastNameRequired"),
  firstName: z.string().trim().min(1, "validation.firstNameRequired"),
  email: z.string().trim().email("validation.emailInvalid"),
  relation: z.string().refine((value) => (FAMILY_RELATIONS as readonly string[]).includes(value), "validation.relation"),
  phoneCountry: z.string().regex(/^[A-Z]{2}$/, "validation.phone"),
  phone: nationalPhone,
});
