# family-expenses — API

API NestJS du foyer. Port **3001**. PostgreSQL, TypeORM (`synchronize: false`), JWT.

Documentation d'ensemble : [docs/TECHNIQUE.md](../docs/TECHNIQUE.md).

## Docker

L'image est construite depuis ce dossier (`Dockerfile`, `docker-compose.yml`). Au démarrage, le conteneur applique les migrations puis lance `node dist/main.js`.

```bash
cp .env.example .env
docker compose up -d --build
```

`GET /` est le healthcheck. Il reste public.

## Sans Docker

Le CLI Nest exige Node **22.22.2** ou plus récent. Node 22.12 plante au chargement du module `ora`. Depuis la racine du dépôt : `nvm use`.

```bash
cp .env.example .env
npm install
npm run migration:run
npm run start:dev
```

`DATABASE_URL` doit viser `localhost`, pas le nom de service `postgres`.
