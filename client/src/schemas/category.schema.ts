import { z } from "zod";

export const categorySchema = z.object({
  name: z.string().trim().min(1, "validation.nameRequired"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "validation.color"),
  direction: z.enum(["in", "out"]),
});

export const subcategorySchema = z.object({
  name: z.string().trim().min(1, "validation.nameRequired"),
});

export type CategoryInput = z.infer<typeof categorySchema>;
export type SubcategoryInput = z.infer<typeof subcategorySchema>;
