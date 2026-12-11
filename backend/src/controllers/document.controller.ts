import type { Request, Response } from 'express';
import { z } from 'zod';

import { currentUser } from '../middleware/authenticate.js';
import * as deletion from '../services/deletion.service.js';
import * as documents from '../services/document.service.js';
import { storedFilePath } from '../services/storage.service.js';
import { replaceDocument, uploadDocuments, type UploadResult } from '../services/upload.service.js';
import type { ApiResponse } from '../types/api.js';
import { FILE_TYPES } from '../types/document.js';
import { AppError } from '../utils/app-error.js';
import { validate } from '../utils/validate.js';
import { wakeWorker } from '../workers/processing.worker.js';

const documentParams = z.object({ documentId: z.uuid('Invalid document ID') });
const versionParams = documentParams.extend({ versionId: z.uuid('Invalid version ID') });

type DocumentResponse = Response<ApiResponse<{ document: documents.DocumentView }>>;

export async function list(
  req: Request,
  res: Response<
    ApiResponse<{
      documents: documents.DocumentView[];
      pendingDeletions: deletion.PendingDeletion[];
    }>
  >,
): Promise<void> {
  const { id: userId } = currentUser(req);
  const [items, pendingDeletions] = await Promise.all([
    documents.listDocuments(userId),
    deletion.listPendingDeletions(userId),
  ]);
  res.json({ success: true, data: { documents: items, pendingDeletions } });
}

/** Also serves as the status check: clients poll it while a version is processing. */
export async function get(req: Request, res: DocumentResponse): Promise<void> {
  const { documentId } = validate(documentParams, req.params);
  const document = await documents.getDocument(currentUser(req).id, documentId);
  res.json({ success: true, data: { document } });
}

export async function upload(
  req: Request,
  res: Response<ApiResponse<UploadResult>>,
): Promise<void> {
  const files = Array.isArray(req.files) ? req.files : [];
  if (files.length === 0) throw new AppError(400, 'NO_FILE', 'Choose at least one file');
  const result = await uploadDocuments(currentUser(req).id, files);
  wakeWorker();
  res.status(201).json({ success: true, data: result });
}

export async function replace(req: Request, res: DocumentResponse): Promise<void> {
  const { documentId } = validate(documentParams, req.params);
  if (!req.file) throw new AppError(400, 'NO_FILE', 'Choose a file');
  const document = await replaceDocument(currentUser(req).id, documentId, req.file);
  wakeWorker();
  res.status(201).json({ success: true, data: { document } });
}

export async function retry(req: Request, res: DocumentResponse): Promise<void> {
  const { documentId, versionId } = validate(versionParams, req.params);
  const document = await documents.retryVersion(currentUser(req).id, documentId, versionId);
  wakeWorker();
  res.json({ success: true, data: { document } });
}

/** 200 when everything is gone, 202 when some cleanup is still pending. */
export async function remove(
  req: Request,
  res: Response<ApiResponse<{ status: 'deleted' | 'cleanup_pending' }>>,
): Promise<void> {
  const { documentId } = validate(documentParams, req.params);
  const complete = await deletion.deleteDocument(currentUser(req).id, documentId);
  res
    .status(complete ? 200 : 202)
    .json({ success: true, data: { status: complete ? 'deleted' : 'cleanup_pending' } });
}

export async function file(req: Request, res: Response): Promise<void> {
  const { documentId, versionId } = validate(versionParams, req.params);
  const version = await documents.getVersion(currentUser(req).id, documentId, versionId);

  // Browsers can show PDF and text; Word files are downloaded.
  const disposition = version.mimeType === FILE_TYPES.docx ? 'attachment' : 'inline';
  const isText = version.mimeType === FILE_TYPES.txt;
  res.set({
    'Content-Type': isText ? `${version.mimeType}; charset=utf-8` : version.mimeType,
    'Content-Disposition': `${disposition}; filename*=UTF-8''${encodeURIComponent(version.originalFileName).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`,
    'Cache-Control': 'private, no-store',
  });
  // The API's content policy would stop the browser's PDF viewer.
  res.removeHeader('Content-Security-Policy');
  res.sendFile(storedFilePath(version.storageKey), { cacheControl: false, dotfiles: 'allow' });
}
