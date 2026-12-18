import { z } from "zod";

export const signInSchema = z.object({
  email: z.string().trim().min(1, "validation.emailRequired").email("validation.emailInvalid"),
  password: z.string().min(1, "validation.passwordRequired"),
});

export const signUpSchema = z
  .object({
    firstName: z.string().trim().min(1, "validation.firstNameRequired"),
    lastName: z.string().trim().min(1, "validation.lastNameRequired"),
    displayName: z.string().trim().min(1, "validation.displayNameRequired"),
    email: z.string().email("validation.emailInvalid"),
    password: z.string().min(8, "validation.passwordLength"),
    confirmPassword: z.string().min(1, "validation.confirmRequired"),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "validation.passwordMismatch",
  });

export const invitationAccountSchema = z
  .object({
    firstName: z.string().trim().min(1, "validation.firstNameRequired"),
    lastName: z.string().trim().min(1, "validation.lastNameRequired"),
    password: z.string().min(8, "validation.passwordLength"),
    confirmPassword: z.string().min(1, "validation.confirmRequired"),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "validation.passwordMismatch",
  });
