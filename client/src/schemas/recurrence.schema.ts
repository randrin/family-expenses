import { z } from "zod";

export const recurrenceSchema = z.object({
  categoryId: z.string().trim().min(1, "validation.category"),
  amount: z.string().trim().min(1, "validation.movementAmount"),
  assignee: z.string().trim().min(1, "validation.member"),
  day: z.string().trim().regex(/^\d{1,2}$/, "validation.day"),
  startMonth: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "validation.month"),
  endMonth: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "validation.month"),
});
