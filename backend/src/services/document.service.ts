import { prisma } from '../database/prisma.js';
import type { DocumentVersion, Prisma, ProcessingStatus } from '../generated/prisma/client.js';
import { AppError } from '../utils/app-error.js';

export type NewVersion = Pick<
  Prisma.DocumentVersionUncheckedCreateInput,
  'originalFileName' | 'mimeType' | 'fileSizeBytes' | 'storageKey'
>;

export interface VersionView {
  id: string;
  versionNumber: number;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  status: ProcessingStatus;
  errorMessage: string | null;
  pageCount: number | null;
  uploadedAt: Date;
  /** True for the one version used to answer questions. */
  isCurrent: boolean;
}

export interface DocumentView {
  id: string;
  title: string;
  createdAt: Date;
  /** Newest first. */
  versions: VersionView[];
}

const withVersions = {
  versions: { orderBy: { versionNumber: 'desc' } },
} as const satisfies Prisma.DocumentInclude;

type DocumentRow = Prisma.DocumentGetPayload<{ include: typeof withVersions }>;

// Storage keys stay on the server.
function toView({ id, title, createdAt, currentVersionId, versions }: DocumentRow): DocumentView {
  return {
    id,
    title,
    createdAt,
    versions: versions.map((version) => ({
      id: version.id,
      versionNumber: version.versionNumber,
      fileName: version.originalFileName,
      mimeType: version.mimeType,
      fileSizeBytes: version.fileSizeBytes,
      status: version.status,
      errorMessage: version.errorMessage,
      pageCount: version.pageCount,
      uploadedAt: version.createdAt,
      isCurrent: version.id === currentVersionId,
    })),
  };
}

// The same 404 whether the document is missing or someone else's, so IDs cannot be probed.
export function documentNotFound(): AppError {
  return new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found');
}

/** Creates a document with its file as version 1, ready for processing. */
export async function createDocument(
  userId: string,
  title: string,
  version: NewVersion,
): Promise<DocumentView> {
  const document = await prisma.document.create({
    data: { userId, title, versions: { create: { ...version, versionNumber: 1 } } },
    include: withVersions,
  });
  return toView(document);
}

export async function listDocuments(userId: string): Promise<DocumentView[]> {
  const documents = await prisma.document.findMany({
    where: { userId, deletedAt: null },
    orderBy: { createdAt: 'desc' },
    include: withVersions,
  });
  return documents.map(toView);
}

export async function getDocument(userId: string, documentId: string): Promise<DocumentView> {
  const document = await prisma.document.findFirst({
    where: { id: documentId, userId, deletedAt: null },
    include: withVersions,
  });
  if (!document) throw documentNotFound();
  return toView(document);
}

/**
 * Adds the next version for processing. The existing version keeps answering questions until
 * the new one is processed successfully.
 */
export async function addDocumentVersion(
  userId: string,
  documentId: string,
  version: NewVersion,
): Promise<DocumentView> {
  await prisma.$transaction(async (tx) => {
    // Checks ownership and locks the row, so parallel uploads get different version numbers.
    const { count } = await tx.document.updateMany({
      where: { id: documentId, userId, deletedAt: null },
      data: { updatedAt: new Date() },
    });
    if (count === 0) throw documentNotFound();

    const latest = await tx.documentVersion.aggregate({
      where: { documentId },
      _max: { versionNumber: true },
    });
    await tx.documentVersion.create({
      data: { ...version, documentId, versionNumber: (latest._max.versionNumber ?? 0) + 1 },
    });
  });
  return getDocument(userId, documentId);
}

export async function getVersion(
  userId: string,
  documentId: string,
  versionId: string,
): Promise<DocumentVersion> {
  const version = await prisma.documentVersion.findFirst({
    where: { id: versionId, documentId, document: { userId, deletedAt: null } },
  });
  if (!version) throw documentNotFound();
  return version;
}

/** Queues a failed version for processing again. */
export async function retryVersion(
  userId: string,
  documentId: string,
  versionId: string,
): Promise<DocumentView> {
  await getVersion(userId, documentId, versionId);
  const newest = (await getDocument(userId, documentId)).versions[0];

  const { count } =
    newest?.id === versionId
      ? await prisma.documentVersion.updateMany({
          where: { id: versionId, status: 'FAILED' },
          data: { status: 'PENDING', errorMessage: null },
        })
      : { count: 0 };
  if (count === 0) {
    throw new AppError(409, 'CANNOT_RETRY', 'Only the newest version can be retried, if it failed');
  }
  return getDocument(userId, documentId);
}
