# Client Stack — Patterns

## NextAuth v5 (App Router)

```ts
// src/auth/auth.ts
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { signInSchema } from "@/schemas/auth.schema";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Credentials({
      async authorize(credentials) {
        const parsed = signInSchema.safeParse(credentials);
        if (!parsed.success) return null;
        return null;
      },
    }),
  ],
  session: { strategy: "jwt" },
  pages: { signIn: "/auth/signin" },
});
```

```ts
// src/app/api/auth/[...nextauth]/route.ts
import { handlers } from "@/auth/auth";

export const { GET, POST } = handlers;
```

Interceptor Axios : poser `Authorization` depuis la session. Ne pas stocker le JWT dans Zustand.

## Argent

```ts
export function formatMinor(amountMinor: number, currency: string) {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(
    amountMinor / 100,
  );
}
```

Le schéma Zod refuse un montant nul, négatif ou avec plus de deux décimales **avant** la conversion en centimes.

## Zustand — UI uniquement

```ts
type MovementFilters = {
  year: number;
  month?: number;
  categoryId?: string;
  assignee?: "general" | string;
  note: string;
};

type ExpensesUiState = {
  filters: MovementFilters;
  isFormOpen: boolean;
  selectedExpenseId: string | null;
  openCreate: () => void;
  closeForm: () => void;
};
```

La liste des mouvements n'est pas dans ce store. General n'est pas un utilisateur du store.

## Zod

```ts
export const expenseStatusSchema = z.enum(["posted", "void"]);

export const assigneeSchema = z.union([
  z.object({ kind: z.literal("member"), userId: z.string().uuid() }),
  z.object({ kind: z.literal("general") }),
]);

export const createMovementSchema = z.object({
  amountMinor: z.number().int().positive(),
  spentOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  categoryId: z.string().uuid(),
  assignee: assigneeSchema,
  note: z.string().trim().max(500).optional(),
});
```

`familyId` ne vient pas du formulaire. L'année et le mois se lisent sur `spentOn`. Le sens se lit sur la catégorie.

## Query

```ts
export const movementKeys = {
  all: ["movements"] as const,
  list: (filters: MovementFilters) => [...movementKeys.all, filters] as const,
};
```

Une mutation réussie invalide `movementKeys.all`. Le skeleton suit `isPending`, pas un état vide.
