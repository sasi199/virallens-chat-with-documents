import { FILE_TYPES } from '../types/document.js';
import { AppError } from '../utils/app-error.js';
import { detectFileType } from '../utils/file-type.js';
import {
  addDocumentVersion,
  createDocument,
  type DocumentView,
  type NewVersion,
} from './document.service.js';
import { deleteFile, saveFile } from './storage.service.js';

export interface UploadedFile {
  originalname: string;
  buffer: Buffer;
}

export interface UploadResult {
  documents: DocumentView[];
  rejected: { fileName: string; message: string }[];
}

/** Keeps only a plain file name: no folders, no control characters. */
function cleanFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? '';
  return base.replace(/\p{C}/gu, '').trim().slice(-200) || 'untitled';
}

/** Validates and stores a file, then records it. Removes the file if recording fails. */
async function storeThen(
  userId: string,
  file: UploadedFile,
  record: (version: NewVersion) => Promise<DocumentView>,
): Promise<DocumentView> {
  const originalFileName = cleanFileName(file.originalname);
  const type = detectFileType(originalFileName, file.buffer);
  const storageKey = await saveFile(userId, type, file.buffer);
  try {
    return await record({
      originalFileName,
      mimeType: FILE_TYPES[type],
      fileSizeBytes: file.buffer.length,
      storageKey,
    });
  } catch (error) {
    await deleteFile(storageKey);
    throw error;
  }
}

/** Accepts the valid files even when others are rejected. Throws only if all are rejected. */
export async function uploadDocuments(
  userId: string,
  files: UploadedFile[],
): Promise<UploadResult> {
  const result: UploadResult = { documents: [], rejected: [] };
  let firstError: AppError | undefined;

  for (const file of files) {
    try {
      const title = cleanFileName(file.originalname);
      result.documents.push(
        await storeThen(userId, file, (version) => createDocument(userId, title, version)),
      );
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      firstError ??= error;
      result.rejected.push({
        fileName: cleanFileName(file.originalname),
        message: error.message,
      });
    }
  }

  if (firstError && result.documents.length === 0) throw firstError;
  return result;
}

export function replaceDocument(
  userId: string,
  documentId: string,
  file: UploadedFile,
): Promise<DocumentView> {
  return storeThen(userId, file, (version) => addDocumentVersion(userId, documentId, version));
}
