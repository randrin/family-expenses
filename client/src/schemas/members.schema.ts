import { z } from "zod";

const phone = z
  .string()
  .trim()
  .refine((value) => value === "" || /^[\d+\s().-]{6,20}$/.test(value), "validation.phone");

export const inviteSchema = z.object({
  lastName: z.string().trim().min(1, "validation.lastNameRequired"),
  firstName: z.string().trim().min(1, "validation.firstNameRequired"),
  email: z.string().trim().email("validation.emailInvalid"),
  phone,
});
