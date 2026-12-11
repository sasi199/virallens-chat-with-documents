import os from 'node:os';
import path from 'node:path';

import { configDefaults, defineConfig } from 'vitest/config';

const testDatabase = process.env.TEST_DATABASE_URL;

export default defineConfig({
  test: {
    globalSetup: 'tests/helpers/global-setup.ts',
    // Database tests share one database, so test files run one at a time.
    fileParallelism: false,
    testTimeout: 20_000,
    exclude: [...configDefaults.exclude, ...(testDatabase ? [] : ['tests/integration/**'])],
    // Set here so that tests can never use the real values in .env.
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDatabase ?? 'postgresql://unused@127.0.0.1:1/unused_test',
      JWT_SECRET: 'test-secret-that-is-at-least-32-characters',
      CORS_ORIGINS: 'http://localhost:3000',
      COOKIE_SAME_SITE: 'lax',
      STORAGE_DIR: path.join(os.tmpdir(), 'virallens-test-storage'),
      MAX_UPLOAD_MB: '1',
      PINECONE_API_KEY: 'test',
      PINECONE_INDEX: 'test',
      EMBEDDING_MODEL: 'test-model',
      EMBEDDING_DIMENSION: '256',
      LLM_PROVIDER: 'anthropic',
      LLM_API_KEY: 'test',
      LLM_MODEL: 'test-model',
      LLM_BASE_URL: 'http://127.0.0.1:1',
      RETRIEVAL_TOP_K: '8',
      RETRIEVAL_MIN_SCORE: '0.15',
    },
  },
});
