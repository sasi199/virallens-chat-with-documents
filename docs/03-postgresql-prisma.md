# 03 – PostgreSQL and Prisma

**Status:** Schema, migration file, client, service ready. `DATABASE_URL` innum set pannala, so database-la tables innum create aagala.

## 1. Enna implement pannom?

User, Document, DocumentVersion, ChatSession, ChatMessage – 5 models, adha TypeScript-la use panna Prisma client.

## 2. Yen?

PostgreSQL dhaan **source of truth**. Yaaru owner, entha version, process aayiducha – ellam inga. Prisma illaati raw SQL ezhudhanum, types-um kidaikkaadhu.

## 3. Eppadi work aagudhu?

```text
schema.prisma --(prisma generate)--> TypeScript client (src/generated/prisma)
      |
      `-------(migration)----------> SQL tables in PostgreSQL
```

**Migration** na database structure change-oda history. Git commit maadhiri, aana database-ku.

### Models

| Model | Yen |
| --- | --- |
| User | Account. Password-a plain text-ah illa, hash-ah (`passwordHash`) vekkuvom |
| Document | User-oda oru document. `userId` kandippa venum |
| DocumentVersion | Ovvoru upload-um oru version. File reference, size, status inga |
| ChatSession | Oru conversation |
| ChatMessage | Andha conversation-la oru message |

**Yen Document, DocumentVersion separate?** "Resume" nu oru document. Puthu file upload pannaa pazhaya file-a overwrite pannaama version 2 add pannuvom. History safe.

**Status flow:** `PENDING -> PROCESSING -> READY` (illa `FAILED`)

**Relations:** Mongoose `ref` maadhiri, aana PostgreSQL-e enforce pannum. Illaadha user-ku document create panna mudiyaadhu. `onDelete: Cascade` na user delete aanaa avanga documents-um delete aagum.

**Index:** Book-oda index page maadhiri. "Indha user-oda documents" query fast-ah varum.

## 4. Files

| File (`backend/`) | Enna |
| --- | --- |
| `prisma/schema.prisma` | Models |
| `prisma.config.ts` | CLI-ku DATABASE_URL kudukkum |
| `prisma/migrations/` | SQL |
| `src/database/prisma.ts` | Oru shared Prisma client |
| `src/services/document.service.ts` | Document create, list, get, version add |
| `src/scripts/check-connections.ts` | Connection check |
| `src/config/env.ts`, `.env.example`, `.gitignore`, `package.json` | Update pannom |

## 5. Internally enna nadakkudhu?

`prisma.ts`-la **ore oru** client. Adhukkulla connection pool irukku; ovvoru request-kum puthu connection open panna slow aagum.

`addDocumentVersion`: rendu upload ore time-la vandhaa rendum "version 2" aaga koodaadhu. Adhanaala transaction-la document row-a first lock pannitu, apram next number edukkurom.

## 6. Frontend -> backend

Innum document API illa. Vandha apram: frontend `services/` -> HTTP -> Express route.

## 7. Backend -> PostgreSQL

```text
Controller -> document.service.ts -> prisma -> adapter-pg -> PostgreSQL :5432
```

## 8. Eppadi test pannuradhu? (nee panna vendiyadhu)

**Step 1.** `backend/.env`-la:

```text
DATABASE_URL=postgresql://postgres:UN_PASSWORD@localhost:5432/Chat_with_your_docs_db?schema=public
```

Password-la special character irundhaa encode pannanum: `@` = `%40`, `#` = `%23`, `/` = `%2F`, `:` = `%3A`, `%` = `%25`.

**Step 2.**

```bash
cd backend
npm run db:status          # enna apply aaganum nu paaru
npm run db:deploy          # tables create
npm run check:connections
```

`db:deploy` pending migrations mattum apply pannum; database-a reset pannaadhu.

### Migration file eppadi create pannom?

`prisma migrate dev`-ku database venum; namma kitta appo connection illa. Adhanaala database illaamale SQL generate pannom:

```bash
npx prisma validate
npx prisma generate
npx prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script
```

## 9. Expected output

```text
[OK] PostgreSQL: database "Chat_with_your_docs_db", 5 of 5 app tables present
```

pgAdmin-layum paakalaam: Databases > Chat_with_your_docs_db > Schemas > public > Tables.

## 10. Common errors

| Error | Reason | Solution |
| --- | --- | --- |
| `AuthenticationFailed` | Password thappu | `.env` check pannu |
| `DatabaseNotReachable` | Encode pannaadha special character, illa host thappu | Encode pannu |
| `ECONNREFUSED` | PostgreSQL run aagala / port thappu | Windows Services-la `postgresql-x64-16` start pannu |
| `DatabaseDoesNotExist` | Name case-sensitive | `Chat_with_your_docs_db` exact-ah |
| `P3005` | Database-la already tables irukku | **Reset pannaadha**, first enna tables nu paaru |
| `Cannot find module .../generated/prisma` | Client generate pannala | `npm run db:generate` |
