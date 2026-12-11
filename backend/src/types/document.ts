/** Text from one page. `pageNumber` is null for formats without pages. */
export interface ExtractedPage {
  pageNumber: number | null;
  text: string;
}

export interface TextChunk {
  pageNumber: number | null;
  content: string;
}

export const FILE_TYPES = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  txt: 'text/plain',
} as const;

export type FileType = keyof typeof FILE_TYPES;
