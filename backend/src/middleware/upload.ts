import multer from 'multer';

import { env } from '../config/env.js';

export const MAX_FILES = 5;

// Held in memory, so nothing reaches the disk before it is validated.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxUploadMb * 1024 * 1024, files: MAX_FILES },
  defParamCharset: 'utf8',
});

export const uploadFiles = upload.array('files', MAX_FILES);
export const uploadFile = upload.single('file');
