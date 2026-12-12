# 08 – Embeddings and Vector Search

**Status:** Vector search code ready. Embedding model **un approval-ku waiting**.

## Embedding na enna?

Text-ah numbers list-ah maathuradhu. Andha list-oda length dhaan **dimension**.

```text
"monthly salary" -> [0.12, -0.40, ...]
"pay per month"  -> [0.11, -0.38, ...]   pakkathula
"banana bread"   -> [-0.70, 0.22, ...]   dhooram
```

## Yen model, dimension serndhu choose pannanum?

Pinecone index create pannum bodhu dimension fix aagidum. Model 1024 kuduthu index 1536 na error. Model maathinaa ella documents-um thirumba embed pannanum. Document-kum question-kum **same model** venum.

## Options (December 2026-la paathadhu)

| Model | Dimension | Cost | Extra account |
| --- | --- | --- | --- |
| **llama-text-embed-v2** (Pinecone-hosted) – recommended | 1024 | Starter plan-la monthly free tokens; free limit thaandinaa $0.16 / 1M (paid plan) | Illa |
| multilingual-e5-large (Pinecone-hosted) | 1024 | Adhe maadhiri; $0.08 / 1M (paid plan) | Illa |
| text-embedding-3-small (OpenAI) | 1536 | $0.02 / 1M | OpenAI account + billing |
| Gemini Embedding 2 (Google) | 3072 default | Free tier; paid-la $0.20 / 1M | Google API key |

Free amount: 5M tokens/month per model nu sources solludhu. Sign up pannum bodhu [Pinecone pricing](https://pinecone.io/pricing/)-la confirm pannu.

## Recommendation

**llama-text-embed-v2, 1024 dimensions, cosine.** Same Pinecone key podhum, puthu package illa, Starter plan-la free.

Tamil documents nariya irundhaa first sample-la quality test pannanum.

## Search flow

```text
Question -> embedding -> Pinecone query (topK + userId filter) -> matching chunks
```

`topK` = evlo best matches venum. `score` = evlo similar.

Sources: [llama-text-embed-v2](https://docs.pinecone.io/models/llama-text-embed-v2), [multilingual-e5-large](https://docs.pinecone.io/models/multilingual-e5-large), [Pinecone pricing](https://pinecone.io/pricing/), [OpenAI](https://developers.openai.com/api/docs/models/text-embedding-3-small), [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing)
