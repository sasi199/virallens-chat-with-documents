# ViralLens – Chat With Your Documents

ViralLens lets users upload documents and ask questions about them. Answers are grounded in the user's own documents using retrieval-augmented generation (RAG).

Learning notes in Thanglish are in [docs/](docs/01-project-overview.md).

## Objectives

- Give each user a private document library with version history.
- Answer questions from document content, citing the source and page.
- Keep every user's data isolated from other users.

## Features and status

| Feature | Status |
| --- | --- |
| Frontend and backend foundation, health check | Complete and tested |
| PostgreSQL schema, initial migration, Prisma client | Built; waiting for `DATABASE_URL` to be applied and tested |
| Document database service (ownership, versions) | Built; not yet tested against PostgreSQL |
| Pinecone client and vector service | Built; requests checked locally, not yet tested against Pinecone |
| Embeddings | Waiting for model approval |
| Authentication | Planned |
| Document upload and processing | Planned |
| Chat and RAG | Planned |

## Technology stack

| Area | Technology |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Backend | Node.js, Express 5, TypeScript |
| Relational database | PostgreSQL 16, Prisma 7 |
| Vector database | Pinecone |

## Architecture

```mermaid
flowchart LR
  Browser[Next.js frontend] -->|HTTP JSON| API[Express API]
  API -->|Prisma| PG[(PostgreSQL)]
  API -->|Pinecone SDK| PC[(Pinecone)]
```

The frontend and backend are independent applications. The browser never contacts PostgreSQL or Pinecone directly.

- **Frontend:** components call a module in `services/`, which uses the HTTP client in `lib/api/`.
- **Backend:** routes call controllers, controllers call services, and services use the clients in `database/`.

The databases are not connected to any API route yet.

### PostgreSQL and Pinecone responsibilities

| PostgreSQL | Pinecone |
| --- | --- |
| Source of truth: users, documents, versions, processing status, chat history | Search index: chunk vectors and the IDs that link them to PostgreSQL |

### Database schema

```mermaid
erDiagram
  User ||--o{ Document : owns
  User ||--o{ ChatSession : owns
  Document ||--o{ DocumentVersion : has
  ChatSession ||--o{ ChatMessage : contains
```

| Model | Purpose |
| --- | --- |
| `User` | Account. Email is unique. |
| `Document` | A logical document belonging to one user. |
| `DocumentVersion` | One uploaded file: file reference, metadata, and status (`PENDING`, `PROCESSING`, `READY`, `FAILED`). The highest `versionNumber` is current. |
| `ChatSession` | A conversation belonging to one user. |
| `ChatMessage` | A `USER` or `ASSISTANT` message, with optional citations. |

Deleting a parent row deletes its children. Vectors and files are outside PostgreSQL and must be deleted by the application.

## Project structure

```text
frontend/src/
  app/          Routes, layout and global styles
  components/   Reusable UI (ui/) and page chrome (layout/)
  features/     Feature-specific components
  services/     One module per API resource
  lib/api/      HTTP client and API error type
  config/       Environment configuration
  types/        Shared types

backend/
  prisma/       Database schema and migrations
  src/
    routes/       URL-to-controller mapping
    controllers/  Request and response handling
    services/     Business logic, PostgreSQL and vector operations
    database/     Prisma and Pinecone clients
    middleware/   404 and centralized error handling
    config/       Environment and CORS
    types/        Shared types
    utils/        AppError
    scripts/      Connection check
    generated/    Prisma client (generated, not committed)

docs/           Learning guide in Thanglish
```

## Installation

Requires Node.js 22.12 or newer, PostgreSQL with an existing database, and a Pinecone account. Run each app in its own terminal.

**Backend**

```bash
cd backend
npm install
cp .env.example .env       # skip if .env exists; then fill in the values
npm run db:generate
npm run db:deploy
npm run check:connections
npm run dev                # http://localhost:5000
```

**Frontend**

```bash
cd frontend
npm install
cp .env.example .env.local # skip if .env.local exists
npm run dev                # http://localhost:3000
```

## Environment variables

Environment files are ignored by Git. Never commit real values.

| App | Variable | Purpose |
| --- | --- | --- |
| Backend | `NODE_ENV` | `development`, `production` or `test` |
| Backend | `PORT` | API port, default 5000 |
| Backend | `CORS_ORIGINS` | Comma-separated browser origins allowed to call the API |
| Backend | `DATABASE_URL` | PostgreSQL connection string |
| Backend | `PINECONE_API_KEY` | Pinecone API key |
| Backend | `PINECONE_INDEX` | Pinecone index name |
| Frontend | `NEXT_PUBLIC_API_URL` | Backend base URL. Public: never put a secret here. |

## Scripts

| Script | Frontend | Backend |
| --- | --- | --- |
| `npm run dev` | Dev server | Dev server with reload |
| `npm run build` | Production build | Generate the Prisma client and compile to `dist/` |
| `npm start` | Serve the build | Run the compiled server |
| `npm run typecheck` | Type-check | Type-check |
| `npm run lint` | ESLint | – |

### Database commands (backend)

| Command | Purpose |
| --- | --- |
| `npm run db:generate` | Regenerate the Prisma client |
| `npm run db:deploy` | Apply pending migrations; never resets data |
| `npm run db:status` | Show which migrations are applied |
| `npm run db:migrate -- --name <name>` | Create a migration after editing the schema (development only). If it asks to reset the database, refuse. |
| `npm run check:connections` | Read-only PostgreSQL and Pinecone check |

## API

Responses are `{ "success": true, "data": ... }` or `{ "success": false, "error": { "code", "message" } }`.

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | Confirms the API is running. Does not check the databases. |

## RAG workflow (planned)

1. **Ingest:** upload a file, extract its text, split it into chunks, embed the chunks, and store the vectors in Pinecone.
2. **Answer:** embed the question, search the user's vectors, send the best chunks to a language model, and save the answer with its citations.

Only vector storage and search are built so far. Where chunk text is stored will be decided with document processing.

## Security

Implemented:

- Every vector search and delete includes a `userId` filter, built in one place in `vector.service.ts`.
- Document queries are scoped to the owner. Other users' documents return 404.
- Internal and Pinecone errors are logged on the server; clients get a generic message.
- CORS allow list; secrets only in ignored environment files.

Planned: authentication, upload validation, rate limiting. **Do not deploy publicly before authentication exists.**

## Testing

Run in `backend/`:

```bash
npm run typecheck
npm run build
npm run check:connections
```

Run in `frontend/`:

```bash
npm run lint
npm run typecheck
npm run build
```

There are no automated tests yet.

## Deployment

Not deployed yet.

- **Backend:** set the production environment variables, then run `npm ci`, `npm run build`, `npm run db:deploy` and `npm start`.
- **Frontend:** set `NEXT_PUBLIC_API_URL` before building, then run `npm ci`, `npm run build` and `npm start`. Add its URL to the backend's `CORS_ORIGINS`.

## Known limitations

- The PostgreSQL and Pinecone connections have not been verified yet.
- No authentication, upload, embeddings or chat yet.
- `npm audit` reports three high-severity entries, all from one ReDoS advisory in `effect`, used by the Prisma CLI (a development dependency). The suggested fix is a major downgrade, so it was not applied.
