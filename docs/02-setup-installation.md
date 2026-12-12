# 02 – Setup and Installation

Inga irukkura install commands ellam actual-ah run pannadhu.

## Production vs development dependency

- **Production (`dependencies`)**: app run aagum bodhu venum. `npm install x`
- **Development (`devDependencies`)**: coding/build time-la mattum venum. `npm install -D x`

## Phase 1 – Project setup

### Frontend

```bash
npx --yes create-next-app@latest frontend --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --disable-git --yes
```

- **Yen?** Next.js, TypeScript, Tailwind, ESLint ellam oru command-la setup aaga.
- **Enna problem solve aagudhu?** Manual config thevai illa.
- `--app` = App Router. `--src-dir` = code `src/`-kulla. `@/*` = `../../` illaama import panna shortcut.

| Package | Type | Enna pannum | Engu use aagudhu | Alternative |
| --- | --- | --- | --- | --- |
| next | Prod | React framework, routing, build | `frontend/src/app` | Vite + React Router |
| react, react-dom | Prod | UI library | Ella component-um | Vue |
| tailwindcss, @tailwindcss/turbopack | Dev | CSS utility classes | `className` | CSS Modules |
| typescript, @types/* | Dev | Type checking | Ella `.ts`/`.tsx` | JavaScript |
| eslint, eslint-config-next | Dev | Code mistakes kandupidikkum | `npm run lint` | Biome |

### Backend

```bash
npm init -y
npm install express cors dotenv
npm install -D typescript@5 tsx rimraf @types/node@22 @types/express @types/cors
```

| Package | Type | Enna pannum | Engu use aagudhu | Alternative |
| --- | --- | --- | --- | --- |
| express | Prod | HTTP server | `src/app.ts` | Fastify |
| cors | Prod | Frontend (3000) backend (5000)-a call panna browser-ku permission | `src/config/cors.ts` | Manual headers |
| dotenv | Prod | `.env` file-a read pannum | `src/config/env.ts` | Node `--env-file` |
| typescript | Dev | Type check, `dist/`-ku compile | `npm run build` | JavaScript |
| tsx | Dev | TypeScript-a direct-ah run pannum, auto-reload | `npm run dev` | nodemon + ts-node |
| rimraf | Dev | Pazhaya `dist/` delete pannum (Windows-layum work aagum) | `npm run build` | `fs.rm` |
| @types/* | Dev | Libraries-ku TypeScript types | Editor, build | – |

## Phase 2 – Databases

```bash
npm install @prisma/client@7 @prisma/adapter-pg@7 @pinecone-database/pinecone@9
npm install -D prisma@7
```

| Package | Type | Yen / enna pannum | Engu use aagudhu | Alternative |
| --- | --- | --- | --- | --- |
| prisma | Dev | CLI: schema check, migration, client generate | `npm run db:*` | Drizzle Kit |
| @prisma/client | Prod | TypeScript-la irundhu query panna (Mongoose maadhiri) | `src/generated/prisma` | Drizzle, TypeORM |
| @prisma/adapter-pg | Prod | Prisma 7-ku database driver thaniya venum. Idhu PostgreSQL-oda pesum | `src/database/prisma.ts` | Vera database-ku vera adapter |
| @pinecone-database/pinecone | Prod | Official Pinecone SDK | `src/database/pinecone.ts` | Qdrant, Weaviate |

Yen `@7`, `@9` nu version? Naalaiku puthu major version vandhaalum namma code odaiyaama irukka.

## App-a run panna

```bash
cd backend
npm run dev
```

Vera terminal-la:

```bash
cd frontend
npm run dev
```

Browser: http://localhost:3000. "Backend status: Connected (development)" nu theriyanum.

## Un manual steps

1. `backend/.env`-la `DATABASE_URL` fill pannu – [03](03-postgresql-prisma.md)
2. Pinecone index create panni keys fill pannu – [04](04-pinecone-setup.md)
