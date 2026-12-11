/** Creates the Pinecone index named in PINECONE_INDEX, unless it already exists. */
import { env } from '../config/env.js';
import { getPinecone } from '../database/pinecone.js';

try {
  const { client, indexName } = getPinecone();
  const { indexes = [] } = await client.listIndexes();

  if (indexes.some(({ name }) => name === indexName)) {
    console.log(`Index "${indexName}" already exists. Nothing was changed.`);
  } else {
    console.log(`Creating index "${indexName}"...`);
    await client.createIndex({
      name: indexName,
      dimension: env.embeddingDimension,
      metric: 'cosine',
      spec: { serverless: { cloud: 'aws', region: 'us-east-1' } },
      waitUntilReady: true,
    });
    console.log('Done.');
  }
} catch (error) {
  console.error('Failed:', error instanceof Error ? error.message : 'unknown error');
  process.exitCode = 1;
}
