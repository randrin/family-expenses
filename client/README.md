# family-expenses — client

Application Next.js 16 (App Router). Port **3000**. La session est NextAuth v5. Les données passent par Axios vers l'API `http://localhost:3001`.

Documentation d'ensemble : [docs/TECHNIQUE.md](../docs/TECHNIQUE.md).

Le client n'a pas d'image Docker. L'API et PostgreSQL se lancent avec `server/docker-compose.yml`.

```bash
cp .env.example .env.local
npm install
npm run dev
```
