import type { Index } from '@pinecone-database/pinecone';

import { missingConfig } from '../config/env.js';
import { getPinecone } from '../database/pinecone.js';
import type { ChunkMetadata, ChunkVector, VectorMatch, VectorSearch } from '../types/vector.js';
import { AppError } from '../utils/app-error.js';
import { getEmbeddingProvider } from './ai/embedding.provider.js';

/** Pinecone embeds at most 96 texts per request. */
const BATCH_SIZE = 96;

/** Throws a clear error when Pinecone is not set up. */
export function requireVectorStore(): void {
  if (missingConfig.pinecone().length > 0) {
    throw new AppError(503, 'AI_NOT_CONFIGURED', 'AI search is not configured yet');
  }
}

type Filter = Record<string, { $eq: string } | { $in: string[] }>;

/**
 * Every search and delete filter is built here, so none can leave out the owner.
 * `userId` must come from the authenticated session, never from the request body.
 */
function ownedBy(userId: string, conditions: Filter = {}): Filter {
  if (!userId) throw new Error('userId is required for vector operations');
  return { ...conditions, userId: { $eq: userId } };
}

/** Stops Pinecone's own error details from reaching API clients. */
async function withIndex<T>(operation: (index: Index<ChunkMetadata>) => Promise<T>): Promise<T> {
  const { client, indexName } = getPinecone();
  try {
    return await operation(client.index<ChunkMetadata>({ name: indexName }));
  } catch (error) {
    console.error('Vector store request failed:', error instanceof Error ? error.message : error);
    throw new AppError(502, 'VECTOR_STORE_ERROR', 'Document search is currently unavailable');
  }
}

/** Text field that Pinecone embeds by itself, by index name. Null: the index stores vectors. */
const textFields = new Map<string, string | null>();

/**
 * Pinecone has two kinds of index, with different APIs. A "document schema" index embeds its
 * text itself; a classic index stores vectors that the app makes with its embedding provider.
 */
async function getTextField(): Promise<string | null> {
  const { client, indexName } = getPinecone();
  const known = textFields.get(indexName);
  if (known !== undefined) return known;

  const { schema } = await withIndex(() => client.describeIndex(indexName));
  const fields = Object.entries(schema?.fields ?? {});
  const field = fields.find(([, definition]) => 'embed' in definition && definition.embed);
  const name = field?.[0] ?? null;
  textFields.set(indexName, name);
  return name;
}

async function deleteMatching(filter: Filter): Promise<void> {
  const textField = await getTextField();
  await withIndex(async (index) => {
    if (textField) {
      await index.documents.delete({ filter });
      return;
    }
    try {
      await index.deleteMany({ filter });
    } catch (error) {
      // The index has no vectors yet, so there is nothing to delete.
      if (!(error instanceof Error && error.name === 'PineconeNotFoundError')) throw error;
    }
  });
}

/** Inserts vectors. Repeating a call overwrites the same vectors instead of duplicating them. */
export async function upsertChunks(userId: string, chunks: ChunkVector[]): Promise<void> {
  if (!userId) throw new Error('userId is required for vector operations');

  const textField = await getTextField();
  const entries = chunks.map(
    ({ content, documentId, documentVersionId, chunkId, pageNumber }) => ({
      id: `${documentVersionId}#${chunkId}`,
      content,
      metadata: {
        userId,
        documentId,
        documentVersionId,
        chunkId,
        ...(pageNumber !== undefined && { pageNumber }),
      },
    }),
  );

  if (textField) {
    await withIndex(async (index) => {
      for (let start = 0; start < entries.length; start += BATCH_SIZE) {
        const documents = entries
          .slice(start, start + BATCH_SIZE)
          .map(({ id, content, metadata }) => ({ _id: id, [textField]: content, ...metadata }));
        await index.documents.upsert({ documents });
      }
    });
    return;
  }

  const vectors = await getEmbeddingProvider().embedDocuments(
    entries.map(({ content }) => content),
  );
  const records = entries.map(({ id, metadata }, i) => ({ id, metadata, values: vectors[i] ?? [] }));
  await withIndex(async (index) => {
    for (let start = 0; start < records.length; start += BATCH_SIZE) {
      await index.upsert({ records: records.slice(start, start + BATCH_SIZE) });
    }
  });
}

export async function searchChunks(
  userId: string,
  { question, topK, documentVersionIds }: VectorSearch,
): Promise<VectorMatch[]> {
  // An empty selection means "no documents", not "all documents".
  if (documentVersionIds.length === 0) return [];

  const filter = ownedBy(userId, { documentVersionId: { $in: documentVersionIds } });

  const textField = await getTextField();

  if (textField) {
    const { matches } = await withIndex((index) =>
      index.documents.search({
        scoreBy: [{ type: 'embed', field: textField, query: question }],
        topK,
        filter,
        includeFields: ['userId', 'documentId', 'documentVersionId', 'chunkId', 'pageNumber'],
      }),
    );
    return matches.map(({ _id, _score, ...metadata }) => ({
      ...(metadata as unknown as ChunkMetadata),
      score: _score ?? 0,
    }));
  }

  const vector = await getEmbeddingProvider().embedQuestion(question);
  const { matches } = await withIndex((index) =>
    index.query({ vector, topK, filter, includeMetadata: true }),
  );

  return matches.flatMap(({ metadata, score }) =>
    metadata ? [{ ...metadata, score: score ?? 0 }] : [],
  );
}

export async function deleteDocumentVectors(userId: string, documentId: string): Promise<void> {
  const filter = ownedBy(userId, { documentId: { $eq: documentId } });
  await deleteMatching(filter);
}

export async function deleteVersionVectors(
  userId: string,
  documentVersionId: string,
): Promise<void> {
  const filter = ownedBy(userId, { documentVersionId: { $eq: documentVersionId } });
  await deleteMatching(filter);
}
