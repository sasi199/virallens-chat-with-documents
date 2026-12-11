import { getDocumentProxy } from 'unpdf';

import type { ExtractedPage } from '../../types/document.js';
import { AppError } from '../../utils/app-error.js';

type PdfDocument = Awaited<ReturnType<typeof getDocumentProxy>>;
type PdfPage = Awaited<ReturnType<PdfDocument['getPage']>>;
type TextContent = Awaited<ReturnType<PdfPage['getTextContent']>>;

// Gaps between pieces of text on a line, as a multiple of the text height.
const COLUMN_GAP = 1.5;
const WORD_GAP = 0.15;

/**
 * Rebuilds lines from positioned text. A wide gap means a table column, so cells become
 * "Name | Role | Salary" instead of running together.
 *
 * Text is read in the order the PDF stores it rather than sorted by position: sorting would
 * interleave the columns of a two-column page.
 */
export function layoutText(items: TextContent['items']): string {
  const lines: string[] = [];
  let line = '';
  let lineY = 0;
  let lineEnd = 0;

  const endLine = (): void => {
    if (line.trim()) lines.push(line.trim());
    line = '';
  };

  for (const item of items) {
    if (!('str' in item) || !item.str.trim()) continue;

    const x: number = item.transform[4];
    const y: number = item.transform[5];
    const height: number = Math.abs(item.transform[3]) || item.height || 10;
    const gap = x - lineEnd;

    const sameLine = line !== '' && Math.abs(y - lineY) < height / 2 && gap > -height;
    if (!sameLine) endLine();
    else if (gap > height * COLUMN_GAP) line += ' | ';
    else if (gap > height * WORD_GAP && !line.endsWith(' ')) line += ' ';

    line += item.str;
    lineY = y;
    lineEnd = x + item.width;
  }
  endLine();
  return lines.join('\n');
}

export async function extractPdf(content: Buffer): Promise<ExtractedPage[]> {
  let pdf: PdfDocument;
  try {
    pdf = await getDocumentProxy(new Uint8Array(content));
  } catch (error) {
    if (error instanceof Error && error.name === 'PasswordException') {
      throw new AppError(422, 'PASSWORD_PROTECTED', 'The PDF is password protected');
    }
    throw new AppError(422, 'INVALID_FILE', 'The PDF is damaged and could not be read');
  }

  try {
    const pages: ExtractedPage[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const { items } = await page.getTextContent();
      pages.push({ pageNumber, text: layoutText(items) });
      page.cleanup();
    }
    return pages;
  } finally {
    await pdf.loadingTask.destroy();
  }
}
