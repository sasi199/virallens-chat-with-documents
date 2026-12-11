/**
 * Stands in for Pinecone, which needs an API key. It applies metadata filters like the real
 * service. Its "embeddings" only count words, which is enough to rank passages in tests.
 */
import type { ChunkMetadata } from '../../src/types/vector.js';

interface Vector {
  id: string;
  values: number[];
  metadata: ChunkMetadata;
}

type Filter = Record<string, { $eq?: unknown; $in?: unknown[] }>;

export const stored = new Map<string, Vector>();
export const filters: Filter[] = [];
/** Set to make every request of that kind fail. */
export const failing = { embed: false, delete: false, upsert: false };

/** True imitates an index that embeds its text itself. */
export const mode = { embedsText: false };

/** Runs during the next search, to simulate a change made at that moment. */
export const hooks: { duringSearch?: () => Promise<unknown> } = {};

export function reset(): void {
  mode.embedsText = false;
  delete hooks.duringSearch;
  stored.clear();
  filters.length = 0;
  Object.assign(failing, { embed: false, delete: false, upsert: false });
}

const DIMENSION = 256;

export function embedText(text: string): number[] {
  const values = new Array<number>(DIMENSION).fill(0);
  for (const word of text.toLowerCase().match(/\p{L}{3,}|\d+/gu) ?? []) {
    let hash = 7;
    for (const char of word) hash = (hash * 31 + char.charCodeAt(0)) % 1_000_003;
    values[hash % DIMENSION]! += 1;
  }
  const length = Math.hypot(...values) || 1;
  return values.map((value) => value / length);
}

function matches(metadata: Record<string, unknown>, filter: Filter): boolean {
  return Object.entries(filter).every(([key, { $eq, $in }]) =>
    $in ? $in.includes(metadata[key]) : metadata[key] === $eq,
  );
}

const index = {
  documents: {
    async upsert({ documents }: { documents: Record<string, unknown>[] }) {
      const records = documents.map(({ _id, chunk_text, ...metadata }) => ({
        id: _id as string,
        values: embedText(chunk_text as string),
        metadata: metadata as ChunkMetadata,
      }));
      await index.upsert({ records });
    },
    async search(options: { scoreBy: { query: string }[]; topK: number; filter: Filter }) {
      const vector = embedText(options.scoreBy[0]?.query ?? '');
      const { matches: found } = await index.query({ ...options, vector });
      return { matches: found.map(({ id, score, metadata }) => ({ _id: id, _score: score, ...metadata })) };
    },
    delete: (options: { filter: Filter }): Promise<void> => index.deleteMany(options),
  },
  async upsert({ records }: { records: Vector[] }): Promise<void> {
    for (const record of records) stored.set(record.id, record);
    // Fails after writing, as when the connection drops halfway.
    if (failing.upsert) throw new Error('upsert failed');
  },
  async query({ vector, topK, filter }: { vector: number[]; topK: number; filter: Filter }) {
    filters.push(filter);
    await hooks.duringSearch?.();
    const found = [...stored.values()]
      .filter(({ metadata }) => matches(metadata, filter))
      .map((record) => ({
        ...record,
        score: record.values.reduce((sum, value, i) => sum + value * (vector[i] ?? 0), 0),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
    return { matches: found };
  },
  async deleteMany({ filter }: { filter: Filter }): Promise<void> {
    filters.push(filter);
    if (failing.delete) throw new Error('delete failed');
    for (const [id, { metadata }] of stored) if (matches(metadata, filter)) stored.delete(id);
  },
};

export function getPinecone() {
  return {
    // The app remembers the kind of each index by name.
    indexName: mode.embedsText ? 'documents' : 'vectors',
    client: {
      index: () => index,
      describeIndex: async () => ({
        schema: mode.embedsText ? { fields: { chunk_text: { type: 'string', embed: {} } } } : {},
      }),
      inference: {
        async embed({ inputs }: { inputs: string[] }) {
          if (failing.embed) throw new Error('embed failed');
          return { data: inputs.map((text) => ({ values: embedText(text) })) };
        },
      },
    },
  };
}
