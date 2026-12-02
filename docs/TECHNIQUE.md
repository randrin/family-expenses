# Documentation technique — family-expenses

L'API NestJS est la source de vérité. Le client Next.js affiche et envoie des formulaires. PostgreSQL conserve les données. Docker Compose lance PostgreSQL et l'API. Le client se lance avec `npm run dev` sur le port `3000`. L'API écoute sur `3001`, PostgreSQL sur `5432` dans le conteneur.

## Architecture d'exécution

```
Navigateur
    │  http://localhost:3000
    ▼
Client Next.js (NextAuth v5, session JWT)
    │  Axios  Authorization: Bearer <JWT API>
    │  NEXT_PUBLIC_API_URL = http://localhost:3001
    ▼
API NestJS
    │  TypeORM, synchronize: false
    ▼
PostgreSQL 16
```

Le navigateur appelle l'API sur `localhost`, pas sur le nom Docker `server`. Le nom `postgres` n'existe qu'à l'intérieur du réseau Compose : c'est l'hôte utilisé dans `DATABASE_URL` du conteneur API.

Le JWT d'API porte `{ sub, email }`. `familyId` et `role` sont relus sur l'adhésion active (`leftAt` null) à chaque écriture. Le client ne les envoie pas dans le corps des requêtes.

## Modules API

| Module | Routes |
|--------|--------|
| Santé | `GET /` public, réponse `Hello World!` |
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `POST /auth/refresh` |
| Foyer | `POST /families`, `POST /families/join`, `GET /families/current`, `PATCH /families/current`, `POST /families/current/leave` |
| Membres | `GET /families/current/members`, `DELETE /families/current/members/:userId` |
| Catégories | `GET /categories`, `POST /categories`, `PATCH /categories/:id`, `DELETE /categories/:id` |

Routes publiques : `GET /`, `POST /auth/register`, `POST /auth/login`. Le reste passe par la garde JWT globale.

La création d'un foyer insère, dans la même transaction, la catégorie **Salaire ou Revenus** (sens entrée). Le code foyer est généré par l'API (`crypto.randomInt`).

## Image Docker de l'API

L'image suit le schéma Node 22 `bookworm-slim` : étape de build, étape d'exécution, utilisateur `node`, healthcheck HTTP. Le client n'est pas conteneurisé.

| Image | Contexte | Fichier | Processus |
|-------|----------|---------|-----------|
| API | `server/` | `server/Dockerfile` | migrations, puis `node dist/main.js` |
| Base | image officielle | `postgres:16-alpine` | volume `family_expenses_pg` |

L'étape de build installe les outils de compilation (`python3`, `make`, `g++`) pour le module natif `bcrypt`, compile avec `tsc`, puis `npm prune --omit=dev`. L'image finale ne contient pas les dépendances de développement.

`npm ci` utilise le miroir `registry.yarnpkg.com`, y compris pour les URLs déjà écrites dans le lockfile. Le registre npm public coupe la connexion TLS. Les sommes d'intégrité du lockfile restent celles du dépôt.

Healthchecks :

- API : `GET /` sur le port `3001`
- PostgreSQL : `pg_isready`

L'API attend que PostgreSQL soit sain. L'entrée du conteneur exécute `migration:run` avant d'écouter. Un échec de migration empêche le processus de démarrer, et Compose le relance (`restart: unless-stopped`).

## Variables

Fichier `server/.env`, copié depuis `server/.env.example`. Il est ignoré par git. Les commandes Compose se lancent depuis `server/`.

| Variable | Où | Rôle |
|----------|----|------|
| `POSTGRES_USER` | Postgres et URL de l'API | Utilisateur, défaut `family` |
| `POSTGRES_PASSWORD` | Postgres et URL de l'API | Mot de passe, défaut `family` |
| `POSTGRES_DB` | Postgres et URL de l'API | Base `family_expenses` |
| `POSTGRES_PORT` | Hôte | Port publié, défaut `5432`. Si ce port est déjà pris, le changer dans `.env`. |
| `JWT_SECRET` | API | Signature des JWT |
| `JWT_EXPIRES_IN_SECONDS` | API | Durée, défaut 7 jours |
| `CLIENT_ORIGIN` | API | Origine CORS, `http://localhost:3000` |

Le client lit `client/.env.local` : `NEXT_PUBLIC_API_URL`, `AUTH_SECRET` et `AUTH_URL`. Ces variables ne passent pas par Compose.

`DATABASE_URL` du conteneur API est construit par Compose :

```text
postgresql://USER:PASSWORD@postgres:5432/family_expenses
```

Pour `npm run start:dev` hors Docker, `server/.env` utilise `localhost` à la place de `postgres`. Ne pas recopier cette URL dans le conteneur.

Un mot de passe PostgreSQL qui contient `@`, `:`, `/` ou `#` casse l'URL. Pour Compose, garder un mot de passe sans ces caractères, ou encoder la valeur.

Les valeurs `replace-with-a-long-random-secret` et `family` / `family` ne conviennent pas à un serveur exposé.

## Schéma

`synchronize` est `false`. Chaque changement de tables est une migration dans `server/src/database/migrations/`.

Le `DataSource` cherche les migrations à côté de son fichier (`migrations/*.ts` en développement, `migrations/*.js` dans `dist`). La commande locale reste :

```bash
cd server
npm run migration:run
```

Elle lit `server/.env` (`node --env-file=.env`). Compose lit le même fichier pour `POSTGRES_*`, `JWT_SECRET` et `CLIENT_ORIGIN`. Le conteneur ne reprend pas `DATABASE_URL` : son hôte est `postgres`.

Migrations présentes :

1. table `users`
2. tables `families`, `memberships`, `categories`

## Commandes

```bash
cd server
docker compose up -d --build
docker compose ps
docker compose logs -f server
docker compose down
docker compose down -v    # supprime aussi le volume PostgreSQL
```

Rebuild de l'API :

```bash
cd server
docker compose build server
docker compose up -d
```

## Développement hors conteneur

| Processus | Commande | Port |
|-----------|----------|------|
| API | `cd server && npm run start:dev` | 3001 |
| Client | `cd client && npm run dev` | 3000 |
| Tests API | `cd server && npm test` | — |

Le client de développement lit `client/.env.local`. L'API de développement lit `server/.env`.

## Hors périmètre de cette infra

Pas de Redis, pas de stockage objet, pas de file d'attente. L'application n'en a pas besoin. PostgreSQL suffit.

Les mouvements, la grille annuelle et les graphiques ne sont pas encore livrés. Le contrat actuel s'arrête aux comptes, au foyer, aux membres et aux catégories.
