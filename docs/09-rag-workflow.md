# 09 – RAG Workflow

**Status: Pending.** Vector store and search layer mattum ready.

## RAG = Retrieval-Augmented Generation

Open-book exam maadhiri: AI memory-la irundhu sollaama, namma kudukkura page-a paathu sollum.

## Plan

```text
1. User question
2. Question-a embedding-ah maathu
3. Pinecone-la search (userId filter-oda)
4. Best chunks edu
5. Question + chunks -> LLM
6. Answer + source pages -> ChatMessage-la save (citations)
```

| Step | Status |
| --- | --- |
| 3 – search | Code ready; real Pinecone test pending |
| 6 – tables | Schema ready; migration apply pannanum |
| 1, 2, 4, 5 | Pending |

**Yen citations?** Answer entha page-la irundhu vandhadhu nu user verify pannalaam.
