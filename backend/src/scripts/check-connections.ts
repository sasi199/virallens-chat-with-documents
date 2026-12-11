/**
 * Read-only check of PostgreSQL and Pinecone: npm run check:connections
 * Prints error codes rather than raw errors, so credentials cannot leak into the terminal.
 */
import { env, missingConfig } from '../config/env.js';

/** Prisma's category for a failed connection, e.g. "AuthenticationFailed". */
function databaseErrorKind(error: Error): string | undefined {
  const { meta } = error as { meta?: { driverAdapterError?: { cause?: { kind?: string } } } };
  return meta?.driverAdapterError?.cause?.kind;
}

function describeError(error: unknown): string {
  if (!(error instanceof Error)) return 'unknown error';
  const kind = databaseErrorKind(error);
  if (kind) return kind;
  const code = 'code' in error && typeof error.code === 'string' ? ` ${error.code}` : '';
  const cause = error.cause instanceof Error ? ` <- ${describeError(error.cause)}` : '';
  return `${error.name}${code}${cause}`;
}

async function checkPostgres(): Promise<string> {
  const { prisma } = await import('../database/prisma.js');
  try {
    const [row] = await prisma.$queryRaw<{ database: string; tables: number }[]>`
      SELECT current_database() AS database,
             (SELECT count(*)::int FROM information_schema.tables
              WHERE table_schema = 'public'
                AND table_name IN ('users', 'documents', 'document_versions', 'document_chunks',
                                   'chat_sessions', 'chat_session_documents', 'chat_messages',
                                   'message_citations')) AS tables`;
    return `database "${row?.database}", ${row?.tables} of 8 app tables present`;
  } finally {
    await prisma.$disconnect();
  }
}

async function checkPinecone(): Promise<string> {
  const { getPinecone } = await import('../database/pinecone.js');
  const { client, indexName } = getPinecone();
  const stats = await client.index({ name: indexName }).describeIndexStats();
  if (stats.dimension !== env.embeddingDimension) {
    throw new Error(`The index dimension must be ${env.embeddingDimension}`);
  }
  return `index "${indexName}", dimension ${stats.dimension}, ${stats.totalRecordCount} vectors`;
}

async function report(
  name: string,
  missing: string[],
  check: () => Promise<string>,
): Promise<boolean> {
  if (missing.length > 0) {
    console.log(`[NOT CONFIGURED] ${name}: set ${missing.join(', ')} in backend/.env`);
    return false;
  }
  try {
    console.log(`[OK] ${name}: ${await check()}`);
    return true;
  } catch (error) {
    console.log(`[FAILED] ${name}: ${describeError(error)}`);
    return false;
  }
}

const results = [
  await report('PostgreSQL', env.databaseUrl ? [] : ['DATABASE_URL'], checkPostgres),
  await report('Pinecone', missingConfig.pinecone(), checkPinecone),
];

// Not called, because every request to a language model costs money.
const missingLlm = missingConfig.llm();
console.log(
  missingLlm.length > 0
    ? `[NOT CONFIGURED] Language model: set ${missingLlm.join(', ')} in backend/.env`
    : `[CONFIGURED, NOT CHECKED] Language model: ${env.llmProvider}, ${env.llmModel}`,
);

process.exitCode = results.every(Boolean) ? 0 : 1;
