import { FILE_TYPES, type ExtractedPage, type FileType } from '../../types/document.js';
import { AppError } from '../../utils/app-error.js';
import { extractDocx } from './docx.js';
import { extractPdf } from './pdf.js';
import { extractTxt } from './txt.js';

const EXTRACTORS: Record<FileType, (content: Buffer) => Promise<ExtractedPage[]>> = {
  pdf: extractPdf,
  docx: extractDocx,
  txt: extractTxt,
};

/** Control characters, except tab and newline. PostgreSQL text cannot hold NUL. */
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000b-\u001f\u007f]/g;

/** Returns every page, including blank ones, so the page count stays correct. */
export async function extractText(mimeType: string, content: Buffer): Promise<ExtractedPage[]> {
  const type = (Object.keys(FILE_TYPES) as FileType[]).find((key) => FILE_TYPES[key] === mimeType);
  if (!type) throw new AppError(415, 'UNSUPPORTED_FILE_TYPE', 'This file type is not supported');

  const pages = (await EXTRACTORS[type](content)).map(({ pageNumber, text }) => ({
    pageNumber,
    text: text.replace(/\r\n?/g, '\n').replace(CONTROL_CHARACTERS, ''),
  }));

  if (pages.every(({ text }) => !text.trim())) {
    throw new AppError(
      422,
      'NO_TEXT',
      type === 'pdf'
        ? 'No readable text was found. Scanned PDFs are not supported'
        : 'No readable text was found in the file',
    );
  }
  return pages;
}
