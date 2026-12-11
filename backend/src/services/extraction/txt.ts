import type { ExtractedPage } from '../../types/document.js';
import { AppError } from '../../utils/app-error.js';

const ENCODINGS_BY_MARK: Record<string, string> = { fffe: 'utf-16le', feff: 'utf-16be' };

export async function extractTxt(content: Buffer): Promise<ExtractedPage[]> {
  const encoding = ENCODINGS_BY_MARK[content.subarray(0, 2).toString('hex')] ?? 'utf-8';
  try {
    const text = new TextDecoder(encoding, { fatal: true }).decode(content);
    return [{ pageNumber: null, text }];
  } catch {
    throw new AppError(422, 'INVALID_FILE', 'The text file must be saved as UTF-8');
  }
}
