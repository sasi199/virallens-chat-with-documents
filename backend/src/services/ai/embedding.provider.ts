import { env, missingConfig } from '../../config/env.js';
import { getPinecone } from '../../database/pinecone.js';
import { AppError } from '../../utils/app-error.js';

/** Implement this to add another embedding service. */
export interface EmbeddingProvider {
  embedDocuments(texts: string[]): Promise<number[][]>;
  embedQuestion(text: string): Promise<number[]>;
}

/** Pinecone accepts at most 96 texts per request. */
const BATCH_SIZE = 96;

/** Models hosted by Pinecone, used with the same API key as the vector database. */
class PineconeEmbeddings implements EmbeddingProvider {
  async embedDocuments(texts: string[]): Promise<number[][]> {
    const vectors: number[][] = [];
    for (let start = 0; start < texts.length; start += BATCH_SIZE) {
      vectors.push(...(await this.embed(texts.slice(start, start + BATCH_SIZE), 'passage')));
    }
    return vectors;
  }

  async embedQuestion(text: string): Promise<number[]> {
    const [vector] = await this.embed([text], 'query');
    if (!vector) throw new Error('No embedding was returned');
    return vector;
  }

  private async embed(inputs: string[], inputType: 'passage' | 'query'): Promise<number[][]> {
    const { client } = getPinecone();
    try {
      const { data } = await client.inference.embed({
        model: env.embeddingModel,
        inputs,
        parameters: { inputType, truncate: 'END' },
      });
      const vectors = data.map((embedding) => ('values' in embedding ? embedding.values : []));
      if (vectors.length !== inputs.length) throw new Error('Unexpected number of embeddings');
      if (vectors.some(({ length }) => length !== env.embeddingDimension)) {
        throw new Error('The embedding size does not match EMBEDDING_DIMENSION');
      }
      return vectors;
    } catch (error) {
      console.error('Embedding request failed:', error instanceof Error ? error.message : error);
      throw new AppError(502, 'EMBEDDING_ERROR', 'The embedding service is currently unavailable');
    }
  }
}

export function getEmbeddingProvider(): EmbeddingProvider {
  if (missingConfig.pinecone().length > 0) {
    throw new AppError(503, 'AI_NOT_CONFIGURED', 'AI search is not configured yet');
  }
  switch (env.embeddingProvider) {
    case 'pinecone':
      return new PineconeEmbeddings();
  }
}
