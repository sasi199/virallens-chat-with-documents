# 07 – Document Processing

**Status: Pending.** Idhu plan mattum.

## Plan

```text
Upload -> file save + DocumentVersion (PENDING)
       -> text extract (PROCESSING)
       -> chunks-ah split
       -> embeddings -> Pinecone
       -> READY (error-na FAILED + errorMessage)
```

**Yen chunks?** 100 page document-oda meaning-a ore vector-la adakka mudiyaadhu. Chinna chunks-ah pirichaa exact paragraph kidaikkum.

## Already ready

- `DocumentVersion` schema-la status, pageCount, chunkCount, errorMessage fields.
- `document.service.ts`-la create, version add.

## Decide panna vendiyadhu

- Entha file types (PDF, DOCX, TXT), max size.
- Files enga store: local folder-a, cloud-a.
- Chunk text enga store: PostgreSQL-a, Pinecone metadata-la-va. Ippo vectors-oda IDs mattum store aagum.
