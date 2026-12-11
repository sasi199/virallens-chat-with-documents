import { prisma } from '../database/prisma.js';
import { AppError } from '../utils/app-error.js';
import { documentNotFound } from './document.service.js';
import { deleteFile } from './storage.service.js';
import { deleteDocumentVectors } from './vector.service.js';

export const REMOVED_ANSWER = 'This answer was removed because a source document was deleted.';

export interface PendingDeletion {
  id: string;
  title: string;
  requestedAt: Date;
  reason: string | null;
}

/**
 * Deletes a document in two steps: hide it immediately, then remove its data everywhere.
 * Returns false when some data could not be removed yet; the worker keeps retrying.
 */
export async function deleteDocument(userId: string, documentId: string): Promise<boolean> {
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.document.updateMany({
      where: { id: documentId, userId },
      data: { deletedAt: new Date(), currentVersionId: null },
    });
    if (count === 0) throw documentNotFound();

    // Answers quote the document, so they must go too.
    const messages = await tx.chatMessage.findMany({
      where: { citations: { some: { documentId } } },
      select: { id: true },
    });
    const messageIds = messages.map(({ id }) => id);
    await tx.chatMessage.updateMany({
      where: { id: { in: messageIds } },
      data: { content: REMOVED_ANSWER, redactedAt: new Date() },
    });
    await tx.messageCitation.deleteMany({ where: { messageId: { in: messageIds } } });
    await tx.chatSessionDocument.deleteMany({ where: { documentId } });
  });
  return removeDocumentData(documentId);
}

/** Every step can be repeated, so a partial failure is fixed by running it again. */
async function removeDocumentData(documentId: string): Promise<boolean> {
  const document = await prisma.document.findFirst({
    where: { id: documentId, deletedAt: { not: null } },
    include: { versions: true },
  });
  if (!document) return true;

  try {
    if (document.versions.some(({ status }) => status === 'PROCESSING')) {
      throw new AppError(409, 'STILL_PROCESSING', 'Waiting for processing to stop');
    }
    if (document.versions.some(({ hasVectors }) => hasVectors)) {
      await deleteDocumentVectors(document.userId, documentId);
    }
    for (const { storageKey } of document.versions) await deleteFile(storageKey);

    // Last, because this row is the record that cleanup is still needed.
    await prisma.document.deleteMany({ where: { id: documentId } });
    return true;
  } catch (error) {
    if (!(error instanceof AppError)) console.error('Document cleanup failed:', error);
    await prisma.document.updateMany({
      where: { id: documentId },
      data: {
        deletionError: error instanceof AppError ? error.message : 'Some data could not be removed',
      },
    });
    return false;
  }
}

export async function retryPendingDeletions(): Promise<void> {
  const pending = await prisma.document.findMany({
    where: { deletedAt: { not: null } },
    select: { id: true },
  });
  for (const { id } of pending) await removeDocumentData(id);
}

export async function listPendingDeletions(userId: string): Promise<PendingDeletion[]> {
  const documents = await prisma.document.findMany({
    where: { userId, deletedAt: { not: null } },
    orderBy: { deletedAt: 'desc' },
  });
  return documents.map(({ id, title, deletedAt, deletionError, updatedAt }) => ({
    id,
    title,
    requestedAt: deletedAt ?? updatedAt,
    reason: deletionError,
  }));
}
