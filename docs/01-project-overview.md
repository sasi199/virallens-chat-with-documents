# 01 – Project Overview

## Enna build panrom?

User oru document upload pannuvaanga, apram adha pathi question kettaa, app andha document-la irundhe answer sollum. Adhu dhaan **ViralLens – Chat With Your Documents**.

## Main concepts

- **PostgreSQL:** Namma main database. User, document, chat history details inga irukkum.
- **Pinecone:** Vector database. Document chunks-oda vectors inga irukkum; meaning vechu search pannum.
- **Embeddings:** Text-ah numbers list-ah (vector) convert pannuradhu. Similar meaning irundhaa numbers-um pakkathula irukkum. Example: "salary" and "monthly pay".
- **RAG:** AI-kitta direct-ah kekkaama, first namma documents-la relevant part-a eduthu, adha context-ah kuduthu answer vaanguradhu.

## MERN developer-ku comparison

| MERN-la | Inga | Difference |
| --- | --- | --- |
| MongoDB | PostgreSQL | Collections illa, fixed-column tables |
| Mongoose | Prisma | Schema-la irundhu TypeScript types automatic-ah varum |
| React + React Router | Next.js App Router | Folder structure dhaan route |
| Express | Express | Same, TypeScript-oda |
| – | Pinecone | Puthusu: meaning-based search |

## Full picture

```text
Browser (Next.js :3000)
   |  HTTP JSON
   v
Express API (:5000)
   |-- Prisma -------> PostgreSQL (users, documents, chats)
   `-- Pinecone SDK -> Pinecone   (vectors)
```

## Status

| Work | Status |
| --- | --- |
| Project setup | Mudinjadhu, tested |
| Prisma schema, migration file | Ezhudhiyaachu; database-la innum apply pannala |
| Pinecone client, vector service | Ezhudhiyaachu; real Pinecone-oda innum test pannala |
| Embeddings | Un approval-ku waiting |
| Login, upload, chat | Pending |

Next: [02 – Setup](02-setup-installation.md)
