import { env, missingConfig } from '../config/env.js';
import { prisma } from '../database/prisma.js';
import type { HealthStatus, ReadinessStatus } from '../types/health.js';

export function getHealthStatus(): HealthStatus {
  return {
    status: 'ok',
    environment: env.nodeEnv,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}

async function canReachDatabase(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

export async function getReadinessStatus(): Promise<ReadinessStatus> {
  const ready = await canReachDatabase();
  return {
    ready,
    database: ready ? 'ok' : 'unavailable',
    vectorStore: missingConfig.pinecone().length === 0 ? 'configured' : 'not_configured',
    languageModel: missingConfig.llm().length === 0 ? 'configured' : 'not_configured',
  };
}
