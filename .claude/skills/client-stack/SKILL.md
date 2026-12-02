---
name: client-stack
description: >-
  Guide le développement du client family-expenses : Next.js 16, React 19,
  TypeScript strict, Tailwind v4, Shadcn/UI, Zustand, TanStack React Query,
  Axios, Zod, NextAuth v5, Vitest et Playwright. Utiliser pour toute tâche
  dans client/ — pages, composants, stores, hooks, auth, schémas Zod, foyers,
  mouvements, catégories ou tests.
---

# Client Stack — family-expenses

## Stack

Next.js 16 · React 19 · TypeScript strict · Tailwind v4 · Shadcn/UI
Zustand · TanStack React Query · Axios · Zod
NextAuth v5
Vitest · Playwright

Compléments UI : lucide-react, sonner, next-themes. Les ajouter avec le premier écran, pas avant.

## Routing

Next.js 16 **App Router** — `src/app/`. Pas de Pages Router.

Le routeur est `client/src/app/`. L'alias `@/*` pointe vers `./src/*`. Ne pas créer un second routeur à côté.

## Séparation des responsabilités

| Couche | Outil | Rôle |
|--------|-------|------|
| UI | React 19 + shadcn/ui | Rendu, événements |
| État client | Zustand | Période, filtres, sheet, sélection |
| État serveur | TanStack React Query | Foyer, membres, mouvements, catégories |
| HTTP | Axios | REST vers le serveur NestJS |
| Validation | Zod | Formulaires + parsing des réponses |
| Auth | NextAuth v5 | Session, guards, JWT |
| Tests unitaires | Vitest | Schémas, stores, utils, hooks |
| Tests e2e | Playwright | Auth, foyer, mouvements |

**Ne jamais** mettre les mouvements, le foyer ou les membres dans Zustand. Query = source de vérité serveur. Zustand = UI.

## Domaine

Un mouvement porte un montant en centimes, une date calendaire, une catégorie du foyer et un affectataire.

- Le **sens** (entrée ou sortie) vient de la catégorie.
- L'**année** et le **mois** sont ceux de `spentOn` (`YYYY-MM-DD`). Pas une seconde date à côté.
- L'**affectataire** est un membre actif du foyer, ou le pot commun `general`.
- **General** n'est pas un compte : pas d'email, pas de mot de passe, pas d'adhésion.
- Une catégorie porte un sens `in` ou `out`. Elle n'a ni membre, ni groupe.
- La création du foyer crée une seule catégorie : **Salaire ou Revenus**, sens entrée. Aucune autre n'est semée.

## Conventions

1. `"use client"` sur tout composant avec état, effets ou événements.
2. Imports via alias `@/` (`@/components`, `@/stores`, `@/schemas`, `@/auth`…).
3. `strict: true` — pas de `any` ; types inférés depuis Zod (`z.infer<typeof schema>`).
4. Réutiliser shadcn avant de créer un composant UI. `npx shadcn@latest add <name>`. `cn()` pour les classes.
5. Hydratation : pas de `new Date()`, `Math.random()`, `localStorage` au premier rendu.
6. Formulaire : schema Zod → `safeParse` → mutation Query. Toast `sonner`.
7. `userId`, `familyId` et `role` viennent de la session NextAuth, jamais d'un champ formulaire.
8. Montants en **centimes entiers**. Pas d'addition de floats dans l'UI.
9. Diff minimal, style du fichier respecté.
10. Pages session ou mouvements : dynamiques. Ne pas mettre ces données dans un cache statique.

## Interdit

- Pages Router (`src/pages/` comme arbre de routes)
- `fetch` / axios dans `useEffect` (passer par un hook Query)
- Mouvements, foyer ou membres dans Zustand ou `localStorage`
- Générer le code foyer côté client
- Créer un utilisateur « General »
- Semer Alimentation, Logement ou une autre catégorie avec le foyer
- Suppression physique d'un mouvement (utiliser `void`)
- Afficher ou muter les données d'un autre foyer
- Enum TypeScript figé comme seule liste de catégories

## Commandes

```bash
cd client
npm run dev
npm run build
npm run lint
npm run test          # Vitest
npm run test:e2e      # Playwright
```

## Checklist

- [ ] Types stricts, schémas Zod sur les entrées
- [ ] Query pour l'API, Zustand pour l'UI
- [ ] Session NextAuth sur les pages protégées
- [ ] Montant en centimes, devise de la famille
- [ ] Pas d'erreur d'hydratation
- [ ] shadcn réutilisé, tokens Tailwind (`bg-background`, `text-foreground`…)
- [ ] Test Vitest (règle / schema / store) ou e2e si parcours utilisateur

## Ressources

- Architecture cible : [architecture.md](architecture.md)
- Règles métier : [business-rules.md](business-rules.md)
- Patterns code : [reference.md](reference.md)
