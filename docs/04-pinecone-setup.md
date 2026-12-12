# 04 – Pinecone Setup

**Status:** Code ready. API key, index innum configure pannala, so real connection innum test pannala.

## 1. Enna implement pannom?

Reusable Pinecone client, adhu mela vector service: insert, search, delete.

## 2. Yen?

PostgreSQL `LIKE '%salary%'` exact word mattum thedum. "Monthly pay evlo?" nu kettaa "salary" kandupidikkaadhu. Pinecone **meaning** vechu thedum.

## 3. Eppadi work aagudhu?

Ovvoru chunk-um oru vector + metadata:

```text
id:       <documentVersionId>#<chunkId>
values:   [0.12, -0.04, ...]
metadata: { userId, documentId, documentVersionId, chunkId, pageNumber }
```

### Security: userId filter

Ella users-oda vectors-um ore index-la irukku. So ella search-layum `userId` filter kandippa venum; illaati oruththar document innoruththarukku theriyum. Adhanaala `ownedBy()` nu ore oru function dhaan filter create pannum. `userId` login session-la irundhu varanum, request body-la irundhu illa.

## 4. Files

| File (`backend/src/`) | Enna |
| --- | --- |
| `database/pinecone.ts` | Client |
| `services/vector.service.ts` | `upsertChunks`, `searchChunks`, `deleteDocumentVectors`, `deleteVersionVectors` |
| `types/vector.ts` | Types |

## 5. Internally

- First use-la dhaan client create aagum. So Pinecone key illaatiyum server start aagum.
- 100 vectors batch-ah upsert pannum, request size limit thaandaama irukka.
- Same ID thirumba upsert pannaa duplicate aagaadhu, overwrite aagum.
- `documentIds: []` na "entha document-um illa" = empty result. "Ella document-um" illa.
- Pinecone error-oda details server log-la mattum; user-ku general message.

## 6. Frontend -> backend

Frontend Pinecone-a **direct-ah call pannaadhu**. API key browser-ku poga koodaadhu.

## 7. Backend -> Pinecone

```text
vector.service.ts -> Pinecone SDK -> HTTPS -> Pinecone cloud
```

## 8. Eppadi test pannuradhu? (nee panna vendiyadhu)

**Embedding model approve panna apram** index create pannu ([08](08-embedding-and-vector-search.md)), yena dimension apram maatha mudiyaadhu.

1. https://app.pinecone.io -la account create pannu.
2. Index create pannu: name `virallens`, dense vectors, dimension **1024**, metric **cosine**, AWS `us-east-1`. (Recommended model-ku.) Integrated embedding vendaam; vectors-a namma code anuppum.
3. API key create panni copy pannu.
4. `backend/.env`:

```text
PINECONE_API_KEY=un_key
PINECONE_INDEX=virallens
```

5. `npm run check:connections`

## 9. Expected output

```text
[OK] Pinecone: index "virallens", dimension 1024, 0 vectors
```

## 10. Common errors

| Error | Reason | Solution |
| --- | --- | --- |
| `NOT CONFIGURED` | Key/index `.env`-la illa | Fill pannu |
| `PineconeAuthorizationError` | API key thappu | Puthu key copy pannu |
| `PineconeNotFoundError` | Index name thappu | Console-la name check pannu |
| Dimension mismatch | Index, model dimension vera vera | Same dimension-la puthu index |
| Upsert panniyum search-la varala | Pinecone update aaga konjam neram edukkum | Sila seconds wait pannu |

## Enna test pannom?

- Thappaana key kuduthaa `PineconeAuthorizationError` mattum varudhu; key print aagala.
- SDK anuppura requests-a local-ah capture panni, upsert/search/delete ellaathulayum `userId` irukku nu check pannom. Idhu real Pinecone search test **illa**.
