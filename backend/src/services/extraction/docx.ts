import mammoth from 'mammoth';

import type { ExtractedPage } from '../../types/document.js';
import { AppError } from '../../utils/app-error.js';

const ENTITIES: Record<string, string> = {
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&amp;': '&',
};

function cellText(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Converts mammoth's simple HTML to text, one line per paragraph and one per table row. */
export function htmlToText(html: string): string {
  return html
    .replace(/<tr>([\s\S]*?)<\/tr>/g, (_row, cells: string) => {
      const values = [...cells.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)];
      return `${values.map(([, cell = '']) => cellText(cell)).join(' | ')}\n`;
    })
    .replace(/<br ?\/?>|<\/(?:p|li|h[1-6])>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(?:lt|gt|quot|#39|amp);/g, (entity) => ENTITIES[entity] ?? entity)
    .replace(/\n{2,}/g, '\n')
    .trim();
}

/** Word files have no fixed pages (they depend on the printer), so there is no page number. */
export async function extractDocx(content: Buffer): Promise<ExtractedPage[]> {
  try {
    const { value } = await mammoth.convertToHtml(
      { buffer: content },
      // Images carry no text; skipping them avoids large inline data.
      { convertImage: mammoth.images.imgElement(async () => ({ src: '' })) },
    );
    return [{ pageNumber: null, text: htmlToText(value) }];
  } catch {
    throw new AppError(422, 'INVALID_FILE', 'The DOCX file is damaged and could not be read');
  }
}
