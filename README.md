# family-expenses

Suivi des entrées et des sorties d'un foyer. Monorepo : client Next.js et API NestJS.

## Structure

```
family-expenses/
├── client/              # Next.js 16, port 3000
├── server/              # NestJS, port 3001, docker-compose.yml
├── docs/TECHNIQUE.md    # Documentation technique
└── ROADMAP.md
```

| Dossier | Documentation | Port |
|---------|---------------|------|
| [`client/`](client/) | [client/README.md](client/README.md) | `3000` |
| [`server/`](server/) | [server/README.md](server/README.md) | `3001` |

Le détail d'architecture, des variables et de l'image Docker de l'API est dans [docs/TECHNIQUE.md](docs/TECHNIQUE.md).

## Stack

| Couche | Technologies |
|--------|-------------|
| Client | React 19 · Next.js 16 (App Router) · TypeScript · Tailwind v4 · shadcn/ui · Zustand · TanStack Query · Axios · Zod · NextAuth v5 |
| API | NestJS · TypeScript · PostgreSQL · TypeORM · JWT · class-validator |
| Infra | Docker Compose (PostgreSQL 16 et API) |

L'API est la source de vérité. Les montants sont des centimes entiers.

## Démarrage de l'API avec Docker

Prérequis : Docker et Docker Compose. Le client reste un processus Node sur la machine.

```bash
cd server && cp .env.example .env && docker compose up -d --build
cd client && cp .env.example .env.local && npm install && npm run dev
```

| URL | Rôle |
|-----|------|
| [http://localhost:3000](http://localhost:3000) | Client, lancé avec `npm run dev` |
| [http://localhost:3001](http://localhost:3001) | API (`GET /` répond `Hello World!`) |

Au démarrage, l'API applique les migrations TypeORM, puis écoute. `synchronize` reste à `false`.

Les secrets de `server/.env.example` servent au poste local. Les remplacer avant tout déploiement.

## Démarrage sans Docker

PostgreSQL doit être joignable, puis :

```bash
cd server && cp .env.example .env && npm install && npm run migration:run && npm run start:dev
cd client && cp .env.example .env.local && npm install && npm run dev
```

`server/.env` pointe vers `localhost`. Compose, lui, joint PostgreSQL par le nom de service `postgres`.
