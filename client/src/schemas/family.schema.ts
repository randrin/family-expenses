import { z } from "zod";

const currencyCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, "validation.currency");

export const createFamilySchema = z.object({
  country: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, "validation.countryRequired"),
  address: z.string().trim(),
  currency: currencyCode,
});

export const joinFamilySchema = z.object({
  code: z.string().trim().regex(/^\d{5}$/, "validation.code"),
});

export const updateFamilySchema = z.object({
  name: z.string().trim().min(5, "validation.nameLength"),
  country: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, "validation.countryRequired"),
  address: z.string().trim(),
  currency: currencyCode,
});

export type CreateFamilyInput = z.infer<typeof createFamilySchema>;
export type JoinFamilyInput = z.infer<typeof joinFamilySchema>;
export type UpdateFamilyInput = z.infer<typeof updateFamilySchema>;
