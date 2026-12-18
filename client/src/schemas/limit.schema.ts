import { z } from "zod";

export const limitSchema = z.object({
  categoryId: z.string().trim().min(1, "validation.category"),
  period: z.string().refine((value): value is "month" | "year" => value === "month" || value === "year", "validation.period"),
  amount: z.string().trim().min(1, "validation.movementAmount"),
  alertPercent: z.string().trim().regex(/^\d{1,3}$/, "validation.alertPercent"),
});

export const limitUpdateSchema = z.object({
  amount: z.string().trim().min(1, "validation.movementAmount"),
  alertPercent: z.string().trim().regex(/^\d{1,3}$/, "validation.alertPercent"),
});
