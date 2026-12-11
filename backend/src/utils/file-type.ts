import { FILE_TYPES, type FileType } from '../types/document.js';
import { AppError } from './app-error.js';

function isPdf(content: Buffer): boolean {
  return content.subarray(0, 1024).includes('%PDF-');
}

/** A .docx file is a ZIP archive that holds word/document.xml. */
function isDocx(content: Buffer): boolean {
  return content.subarray(0, 4).toString('latin1') === 'PK\x03\x04' && content.includes('word/');
}

/** UTF-16 text contains NUL bytes but starts with a byte order mark. */
function isText(content: Buffer): boolean {
  const start = content.subarray(0, 2).toString('hex');
  return start === 'fffe' || start === 'feff' || !content.includes(0);
}

const CHECKS: Record<FileType, (content: Buffer) => boolean> = {
  pdf: isPdf,
  docx: isDocx,
  txt: isText,
};

/** Checks the name and the actual content. The browser's MIME type is not trusted. */
export function detectFileType(fileName: string, content: Buffer): FileType {
  const extension = fileName.split('.').pop()?.toLowerCase() ?? '';
  if (!(extension in FILE_TYPES)) {
    throw new AppError(415, 'UNSUPPORTED_FILE_TYPE', 'Only PDF, DOCX and TXT files are supported');
  }
  if (content.length === 0) throw new AppError(422, 'EMPTY_FILE', 'The file is empty');

  const type = extension as FileType;
  if (!CHECKS[type](content)) {
    throw new AppError(
      422,
      'INVALID_FILE',
      `The file is damaged or is not really a ${extension.toUpperCase()} file`,
    );
  }
  return type;
}
