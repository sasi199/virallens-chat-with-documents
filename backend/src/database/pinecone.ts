import { Pinecone } from '@pinecone-database/pinecone';

import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';

let client: Pinecone | undefined;

function requireConfig(): { apiKey: string; indexName: string } {
  const { pineconeApiKey: apiKey, pineconeIndex: indexName } = env;
  if (!apiKey || !indexName) {
    throw new AppError(503, 'VECTOR_STORE_NOT_CONFIGURED', 'Document search is not configured');
  }
  return { apiKey, indexName };
}

/** Created on first use, so the API can start before Pinecone is configured. */
export function getPinecone(): { client: Pinecone; indexName: string } {
  const { apiKey, indexName } = requireConfig();
  client ??= new Pinecone({ apiKey });
  return { client, indexName };
}
