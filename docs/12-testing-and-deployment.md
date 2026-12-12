# 12 – Testing and Deployment

## Commands

```bash
cd backend
npm run typecheck          # types correct-ah
npm run build              # dist/ create aagudha
npm run check:connections  # PostgreSQL, Pinecone
```

```bash
cd frontend
npm run lint
npm run typecheck
npm run build
```

## Test results – 11 December 2026

| Test | Result |
| --- | --- |
| Backend typecheck, build | Pass |
| Compiled server (`node dist/server.js`), health API | Pass |
| Prisma schema validate, client generate | Pass |
| Running frontend, backend | Innum work aagudhu |
| Thappaana DB password / Pinecone key | Error varudhu, secret print aagala |
| Vector requests-la userId filter | Pass (local capture) |
| Real PostgreSQL connection, migration | **Pending** – DATABASE_URL venum |
| Real Pinecone connection | **Pending** – key, index venum |
| `document.service.ts` database-oda | **Pending** |

Automated tests innum illa.

## Deployment

Innum deploy pannala. Plan:

1. Backend: `npm ci`, `npm run build`, `npm run db:deploy`, `npm start`.
2. Frontend: first `NEXT_PUBLIC_API_URL` set pannu (build time-la code-kulla pogum), apram `npm ci`, `npm run build`, `npm start`.
3. Backend `CORS_ORIGINS`-la frontend URL add pannu.

Production-la `db:migrate` use pannaadha; `db:deploy` mattum.
