import dotenv from 'dotenv';

dotenv.config({ quiet: true });

function optional(name: string): string | undefined {
  return process.env[name]?.trim() || undefined;
}

function oneOf<const T extends string>(name: string, allowed: readonly T[], fallback: T): T {
  const value = optional(name) ?? fallback;
  const match = allowed.find((item) => item === value);
  if (!match) throw new Error(`${name} must be one of: ${allowed.join(', ')}`);
  return match;
}

function number(name: string, fallback: number, min: number, max: number): number {
  const value = Number(optional(name) ?? fallback);
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new Error(`${name} must be a number between ${min} and ${max}`);
  }
  return value;
}

function integer(name: string, fallback: number, min: number, max: number): number {
  const value = number(name, fallback, min, max);
  if (!Number.isInteger(value)) throw new Error(`${name} must be a whole number`);
  return value;
}

/** Validated environment. Import this instead of reading process.env elsewhere. */
export const env = {
  nodeEnv: oneOf('NODE_ENV', ['development', 'production', 'test'], 'development'),
  port: integer('PORT', 5000, 1, 65535),
  corsOrigins: (optional('CORS_ORIGINS') ?? 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  /** How many reverse proxies sit in front of the API. */
  trustProxyHops: integer('TRUST_PROXY_HOPS', 0, 0, 10),

  databaseUrl: optional('DATABASE_URL'),

  jwtSecret: optional('JWT_SECRET'),
  sessionHours: integer('SESSION_HOURS', 24, 1, 720),
  cookieSameSite: oneOf('COOKIE_SAME_SITE', ['lax', 'none'], 'lax'),

  storageDir: optional('STORAGE_DIR') ?? './storage',
  maxUploadMb: integer('MAX_UPLOAD_MB', 10, 1, 100),

  pineconeApiKey: optional('PINECONE_API_KEY'),
  pineconeIndex: optional('PINECONE_INDEX'),

  embeddingProvider: oneOf('EMBEDDING_PROVIDER', ['pinecone'], 'pinecone'),
  embeddingModel: optional('EMBEDDING_MODEL') ?? 'llama-text-embed-v2',
  embeddingDimension: integer('EMBEDDING_DIMENSION', 1024, 1, 20_000),

  llmProvider: oneOf('LLM_PROVIDER', ['anthropic', 'google', 'openai-compatible'], 'anthropic'),
  llmApiKey: optional('LLM_API_KEY'),
  llmModel: optional('LLM_MODEL'),
  llmBaseUrl: optional('LLM_BASE_URL'),

  retrievalTopK: integer('RETRIEVAL_TOP_K', 8, 1, 50),
  /** Only drops clearly unrelated passages; the model decides what answers the question. */
  retrievalMinScore: number('RETRIEVAL_MIN_SCORE', 0, -1, 1),
  /** Logs scores, passage counts and citation checks of every question. Never logs text. */
  ragDebug: optional('RAG_DEBUG') === 'true',
} as const;

/** Names of unset variables. Never includes values, so the result is safe to log. */
export const missingConfig = {
  required: (): string[] => [
    ...(env.databaseUrl ? [] : ['DATABASE_URL']),
    ...(env.jwtSecret ? [] : ['JWT_SECRET']),
  ],
  pinecone: (): string[] => [
    ...(env.pineconeApiKey ? [] : ['PINECONE_API_KEY']),
    ...(env.pineconeIndex ? [] : ['PINECONE_INDEX']),
  ],
  llm: (): string[] => [
    ...(env.llmApiKey ? [] : ['LLM_API_KEY']),
    ...(env.llmModel ? [] : ['LLM_MODEL']),
  ],
};

/** Throws when the API cannot run safely. */
export function assertRequiredEnv(): void {
  const missing = missingConfig.required();
  if (missing.length > 0) {
    throw new Error(`Missing required settings in backend/.env: ${missing.join(', ')}`);
  }
  if (env.jwtSecret && env.jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters');
  }
  if (env.cookieSameSite === 'none' && env.nodeEnv !== 'production') {
    throw new Error('COOKIE_SAME_SITE=none needs HTTPS, so it only works with NODE_ENV=production');
  }
}
