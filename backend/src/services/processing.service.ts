import { randomUUID } from 'node:crypto';

import { prisma } from '../database/prisma.js';
import type { Document, DocumentVersion } from '../generated/prisma/client.js';
import { AppError } from '../utils/app-error.js';
import { chunkPages } from './chunking.service.js';
import { extractText } from './extraction/index.js';
import { readStoredFile } from './storage.service.js';
import { deleteVersionVectors, requireVectorStore, upsertChunks } from './vector.service.js';

type VersionToProcess = DocumentVersion & { document: Document };

/** Bounds the cost of one document: roughly 1,000 pages of text. */
const MAX_CHUNKS = 3000;

/** Puts versions back in the queue that were interrupted by a restart. Call before starting. */
export async function requeueInterruptedVersions(): Promise<void> {
  await prisma.documentVersion.updateMany({
    where: { status: 'PROCESSING' },
    data: { status: 'PENDING' },
  });
}

/** Processes the oldest waiting version. Returns false when nothing is waiting. */
export async function processNextVersion(): Promise<boolean> {
  const waiting = { status: 'PENDING', document: { deletedAt: null } } as const;

  const version = await prisma.documentVersion.findFirst({
    where: waiting,
    orderBy: { createdAt: 'asc' },
    include: { document: true },
  });
  if (!version) return false;

  const claimed = await prisma.documentVersion.updateMany({
    where: { id: version.id, ...waiting },
    data: { status: 'PROCESSING' },
  });
  if (claimed.count === 0) return true;

  try {
    await processVersion(version);
  } catch (error) {
    if (!(error instanceof AppError)) console.error('Document processing failed:', error);
    await prisma.documentVersion.updateMany({
      where: { id: version.id },
      data: {
        status: 'FAILED',
        errorMessage:
          error instanceof AppError ? error.message : 'Something went wrong during processing',
      },
    });
  }
  return true;
}

async function processVersion(version: VersionToProcess): Promise<void> {
  const { userId } = version.document;

  const content = await readStoredFile(version.storageKey);
  const pages = await extractText(version.mimeType, content);
  const chunks = chunkPages(pages).map((chunk, chunkIndex) => ({
    ...chunk,
    chunkIndex,
    id: randomUUID(),
  }));
  if (chunks.length > MAX_CHUNKS) {
    throw new AppError(422, 'DOCUMENT_TOO_LONG', 'The document is too long to process');
  }

  requireVectorStore();

  // Clear what an earlier failed attempt may have left behind.
  if (version.hasVectors) await deleteVersionVectors(userId, version.id);
  await prisma.$transaction([
    prisma.documentChunk.deleteMany({ where: { versionId: version.id } }),
    prisma.documentChunk.createMany({
      data: chunks.map((chunk) => ({ ...chunk, versionId: version.id })),
    }),
  ]);

  // The user may have deleted the document while it was being read.
  const { count } = await prisma.documentVersion.updateMany({
    where: { id: version.id, document: { deletedAt: null } },
    data: { hasVectors: true },
  });
  if (count === 0) throw new AppError(409, 'DOCUMENT_DELETED', 'The document was deleted');

  await upsertChunks(
    userId,
    chunks.map((chunk) => ({
      documentId: version.documentId,
      documentVersionId: version.id,
      chunkId: chunk.id,
      ...(chunk.pageNumber !== null && { pageNumber: chunk.pageNumber }),
      content: chunk.content,
    })),
  );

  await prisma.$transaction([
    prisma.documentVersion.update({
      where: { id: version.id },
      data: {
        status: 'READY',
        errorMessage: null,
        pageCount: pages.some(({ pageNumber }) => pageNumber !== null) ? pages.length : null,
        chunkCount: chunks.length,
        processedAt: new Date(),
      },
    }),
    // Only now does this version replace the previous one, and never a newer one.
    prisma.document.updateMany({
      where: {
        id: version.documentId,
        deletedAt: null,
        OR: [
          { currentVersionId: null },
          { currentVersion: { versionNumber: { lt: version.versionNumber } } },
        ],
      },
      data: { currentVersionId: version.id },
    }),
  ]);
}

/**
 * Removes vectors and text of versions that are no longer current, or whose processing failed.
 * Retrieval already ignores them, so a failure here is harmless and is retried later.
 */
export async function cleanUpObsoleteVersions(): Promise<void> {
  const obsolete = await prisma.documentVersion.findMany({
    where: {
      hasVectors: true,
      status: { in: ['READY', 'FAILED'] },
      currentFor: null,
      document: { deletedAt: null },
    },
    include: { document: true },
  });

  for (const version of obsolete) {
    await deleteVersionVectors(version.document.userId, version.id);
    await prisma.$transaction([
      prisma.documentChunk.deleteMany({ where: { versionId: version.id } }),
      prisma.documentVersion.update({ where: { id: version.id }, data: { hasVectors: false } }),
    ]);
  }
}
