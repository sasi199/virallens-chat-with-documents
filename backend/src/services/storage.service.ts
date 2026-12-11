import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { env } from '../config/env.js';
import type { FileType } from '../types/document.js';
import { AppError } from '../utils/app-error.js';

// Outside any folder the API serves. Files are only reachable through an ownership check.
const root = path.resolve(env.storageDir);

/** Absolute path of a stored file. Refuses keys that point outside the storage folder. */
export function storedFilePath(storageKey: string): string {
  const filePath = path.resolve(root, storageKey);
  if (!filePath.startsWith(root + path.sep)) throw new Error('Invalid storage key');
  return filePath;
}

/** Stores a file under a random name and returns its key. */
export async function saveFile(userId: string, type: FileType, content: Buffer): Promise<string> {
  const storageKey = `${userId}/${randomUUID()}.${type}`;
  const filePath = storedFilePath(storageKey);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, content, { flag: 'wx' });
  return storageKey;
}

export async function readStoredFile(storageKey: string): Promise<Buffer> {
  try {
    return await readFile(storedFilePath(storageKey));
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
    throw new AppError(404, 'FILE_MISSING', 'The stored file is missing. Please upload it again');
  }
}

/** Succeeds when the file is already gone, so cleanup can be retried. */
export async function deleteFile(storageKey: string): Promise<void> {
  await rm(storedFilePath(storageKey), { force: true });
}
