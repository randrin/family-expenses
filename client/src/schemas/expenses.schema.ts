import { z } from "zod";
import { amountToMinor, localToday } from "@/lib/money";

export const cellAmountSchema = z.object({
  amount: z.string().trim().refine((value) => amountToMinor(value) !== null, "validation.amount"),
});

export const movementSchema = z.object({
  amount: z.string().trim().refine((value) => {
    const minor = amountToMinor(value);
    return minor !== null && minor > 0;
  }, "validation.movementAmount"),
  spentOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "validation.date")
    .refine((value) => value <= localToday(), "error.futureDate"),
  categoryId: z.string().trim().min(1, "validation.category"),
  assignee: z.string().trim().min(1, "validation.member"),
  note: z.string().trim().max(500, "validation.note"),
});
