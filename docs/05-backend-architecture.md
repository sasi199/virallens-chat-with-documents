# 05 – Backend Architecture

## Layers

```text
Request -> routes -> controllers -> services -> database -> PostgreSQL / Pinecone
                 error vandhaa -> middleware/error-handler
```

| Folder | Velai | Example |
| --- | --- | --- |
| `routes/` | Entha URL-ku entha controller | `health.routes.ts` |
| `controllers/` | Request vaangi response anuppum | `health.controller.ts` |
| `services/` | Business logic. Express pathi theriyaadhu | `document.service.ts` |
| `database/` | Connection clients mattum | `prisma.ts`, `pinecone.ts` |
| `middleware/` | Ella request-kum common | `error-handler.ts` |
| `config/` | `.env` read panni validate pannum | `env.ts` |
| `types/` | Shared TypeScript types | `vector.ts` |
| `utils/` | Helpers | `app-error.ts` |
| `scripts/` | Terminal-la run panra tools | `check-connections.ts` |
| `generated/` | Prisma ezhudhuradhu. **Edit pannaadha** | – |

**Yen ivlo split?** Controller-la ellam ezhudhinaa test pannavum reuse pannavum kashtam. Services Express illaamalum use pannalaam.

## Example: GET /api/health

1. `app.ts`: CORS, JSON middleware.
2. `routes/index.ts` -> `health.routes.ts`.
3. `health.controller.ts` -> `health.service.ts`.
4. `{ success: true, data: {...} }`

## Error handling

```ts
throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found');
```

Express 5-la async error automatic-ah `errorHandler`-ku pogum; ovvoru controller-layum try/catch thevai illa. Theriyaadha error-na user-ku "Something went wrong" mattum; real error server log-la.

## Import-la yen `.js`?

`import { env } from './env.js'` – file `.ts` dhaan, aana ES modules compiled file name-a kekkum.
