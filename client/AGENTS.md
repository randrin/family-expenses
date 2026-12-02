<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AGENTS.md — Cursor / Codex

Instructions pour les agents qui travaillent sur le **client** family-expenses.

## Projet

Frontend de suivi des dépenses d'un foyer. Dossier : `client/`.

## Stack

Next.js 16 · React 19 · TypeScript strict · Tailwind v4 · Shadcn/UI
Zustand · TanStack React Query · Axios · Zod
NextAuth v5
Vitest · Playwright

Routing : **App Router** (`src/app/`). Pas de Pages Router.

## Architecture (résumé)

| Couche | Outil | Dossier |
|--------|-------|---------|
| UI | React + shadcn | `src/components/` |
| État UI | Zustand | `src/stores/` |
| État serveur | TanStack Query | `src/hooks/` |
| HTTP | Axios | `src/api/` |
| Validation | Zod | `src/schemas/` |
| Auth | NextAuth v5 | `src/auth/` + `src/app/api/auth/` |
| Tests | Vitest / Playwright | `*.test.ts`, `e2e/` |

Query = foyer, membres, catégories, mouvements. Zustand = année, mois, filtres, sheets. Jamais les deux pour la même donnée.

Le routeur est `src/app/`. L'alias `@/*` pointe vers `./src/*`.

## Règles métier (résumé)

- Session requise hors `/` et `/auth/*`. `userId`, `familyId`, `role` depuis la session.
- Un utilisateur, un foyer. Code foyer à 5 chiffres **généré par l'API**.
- Mouvement : centimes, date, catégorie, affectataire membre ou `general`. Année et mois = ceux de la date. Sens = celui de la catégorie.
- General est un pot commun, pas un compte. Une catégorie a un sens, entrée ou sortie, sans membre ni groupe.
- Création du foyer : seule catégorie automatique, **Salaire ou Revenus**.
- `posted` → `void`. Pas de suppression. Totaux = mouvements `posted` seulement.

## Règles de code

1. `"use client"` sur les composants interactifs.
2. Alias `@/`. `cn()` pour Tailwind.
3. Pas de `any`. Types via `z.infer`.
4. Pas de `new Date()` / `localStorage` au premier rendu.
5. Pas de `fetch` dans `useEffect`.
6. Toasts `sonner`. Diff minimal.

## Commandes

```bash
cd client
npm run dev
npm run build
npm run lint
npm run test
npm run test:e2e
```

## Skills

| Outil | Skill |
|-------|--------|
| Cursor | `.cursor/skills/client-stack/SKILL.md` |
| Codex | `.agents/skills/client-stack/SKILL.md` |

Architecture : `architecture.md` · Métier : `business-rules.md` · Patterns : `reference.md`
