function exitWith(message: string): never {
  console.error(message);
  process.exit(1);
}

async function loadConfig() {
  try {
    const config = await import('./config/env.js');
    config.assertRequiredEnv();
    return config;
  } catch (error) {
    return exitWith(error instanceof Error ? error.message : 'Invalid configuration');
  }
}

const { env, missingConfig } = await loadConfig();

// Imported only now: these modules need the settings checked above.
const { createApp } = await import('./app.js');
const { prisma } = await import('./database/prisma.js');
const { startWorker, stopWorker } = await import('./workers/processing.worker.js');

try {
  await prisma.documentChunk.count();
} catch {
  exitWith(
    'Cannot use the database. Check that PostgreSQL is running and DATABASE_URL is correct ' +
      '(npm run check:connections), then create the tables (npm run db:deploy).',
  );
}

for (const [feature, missing] of [
  ['Document processing and search', missingConfig.pinecone()],
  ['Answers', missingConfig.llm()],
] as const) {
  if (missing.length > 0) console.warn(`[NOT CONFIGURED] ${feature}: set ${missing.join(', ')}`);
}

const server = createApp().listen(env.port, (error) => {
  if (error) exitWith(`Failed to start server: ${error.message}`);
  startWorker();
  console.log(`API listening on http://localhost:${env.port} (${env.nodeEnv})`);
});

async function shutdown(): Promise<void> {
  server.close();
  await stopWorker();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown());
process.on('SIGTERM', () => void shutdown());
