import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getEmbeddingProvider } from '../../src/services/ai/embedding.provider.js';
import { getLlmProvider } from '../../src/services/ai/llm.provider.js';
import {
  deleteDocumentVectors,
  deleteVersionVectors,
  searchChunks,
  upsertChunks,
} from '../../src/services/vector.service.js';
import * as pinecone from '../helpers/fake-pinecone.js';

vi.mock('../../src/database/pinecone.js', () => import('../helpers/fake-pinecone.js'));

beforeEach(() => {
  pinecone.reset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe.each([
  ['stores vectors', false],
  ['embeds its text itself', true],
])('vector service, with an index that %s', (_kind, embedsText) => {
  const chunk = (documentId: string, versionId: string, chunkId: string) => ({
    documentId,
    documentVersionId: versionId,
    chunkId,
    content: 'salary',
  });
  const search = (userId: string, documentVersionIds: string[]) =>
    searchChunks(userId, { question: 'salary', topK: 5, documentVersionIds });

  beforeEach(async () => {
    pinecone.mode.embedsText = embedsText;
    await upsertChunks('alice', [chunk('d1', 'v1', 'a'), chunk('d1', 'v2', 'b')]);
    await upsertChunks('bob', [chunk('d2', 'v3', 'c')]);
  });

  it('finds only the selected versions of the user', async () => {
    const found = await search('alice', ['v1', 'v3']);
    expect(found.map(({ chunkId }) => chunkId)).toEqual(['a']);
    expect(pinecone.filters.at(-1)).toEqual({
      documentVersionId: { $in: ['v1', 'v3'] },
      userId: { $eq: 'alice' },
    });
  });

  it('finds nothing when no version is selected', async () => {
    expect(await search('alice', [])).toEqual([]);
  });

  it("cannot delete another user's vectors", async () => {
    await deleteDocumentVectors('alice', 'd2');
    await deleteVersionVectors('alice', 'v3');
    expect(await search('bob', ['v3'])).toHaveLength(1);
  });

  it('deletes one version or a whole document', async () => {
    await deleteVersionVectors('alice', 'v1');
    expect(await search('alice', ['v1', 'v2'])).toHaveLength(1);
    await deleteDocumentVectors('alice', 'd1');
    expect(await search('alice', ['v1', 'v2'])).toHaveLength(0);
  });

  it('refuses to run without a user', async () => {
    await expect(search('', ['v1'])).rejects.toThrow('userId is required');
    await expect(deleteDocumentVectors('', 'd1')).rejects.toThrow('userId is required');
    await expect(upsertChunks('', [])).rejects.toThrow('userId is required');
  });
});

describe('embeddings', () => {
  it('embeds long documents in batches, in order', async () => {
    const texts = Array.from({ length: 200 }, (_, i) => `text ${i}`);
    const vectors = await getEmbeddingProvider().embedDocuments(texts);
    expect(vectors).toEqual(texts.map(pinecone.embedText));
  });

  it('hides provider errors from users', async () => {
    pinecone.failing.embed = true;
    await expect(getEmbeddingProvider().embedQuestion('x')).rejects.toMatchObject({
      code: 'EMBEDDING_ERROR',
      message: expect.not.stringContaining('embed failed'),
    });
  });
});

describe('language model request', () => {
  it('sends instructions and document text separately', async () => {
    const fetchMock = vi.fn(async (_url: unknown, _init?: RequestInit) =>
      Response.json({
        id: 'msg',
        type: 'message',
        role: 'assistant',
        model: 'test-model',
        content: [{ type: 'text', text: '{"ok":true}' }],
        stop_reason: 'end_turn',
        usage: { input_tokens: 1, output_tokens: 1 },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const schema = { type: 'object' };
    const text = await getLlmProvider().generateJson({ system: 'RULES', user: 'DOC', schema });
    expect(text).toBe('{"ok":true}');

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as unknown;
    expect(body).toMatchObject({
      model: 'test-model',
      system: 'RULES',
      messages: [{ role: 'user', content: 'DOC' }],
      output_config: { format: { type: 'json_schema', schema } },
    });
  });
});
