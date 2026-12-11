import { describe, expect, it } from 'vitest';

import { extractText } from '../../src/services/extraction/index.js';
import { FILE_TYPES } from '../../src/types/document.js';
import { detectFileType } from '../../src/utils/file-type.js';
import { makeDocx, makePdf, pdfLines } from '../helpers/files.js';

describe('PDF extraction', () => {
  it('keeps page numbers, including blank pages', async () => {
    const pdf = makePdf([pdfLines('First page'), [], pdfLines('Third page')]);
    expect(await extractText(FILE_TYPES.pdf, pdf)).toEqual([
      { pageNumber: 1, text: 'First page' },
      { pageNumber: 2, text: '' },
      { pageNumber: 3, text: 'Third page' },
    ]);
  });

  it('keeps table columns apart', async () => {
    const pdf = makePdf([
      [
        [72, 720, 'Leave type'],
        [250, 720, 'Days'],
        [72, 700, 'Sick'],
        [250, 700, '12'],
        [72, 660, 'A normal paragraph.'],
      ],
    ]);
    const [page] = await extractText(FILE_TYPES.pdf, pdf);
    expect(page?.text).toBe('Leave type | Days\nSick | 12\nA normal paragraph.');
  });

  it('keeps the columns of a two-column page in reading order', async () => {
    const pdf = makePdf([
      [
        [72, 720, 'Left one'],
        [72, 700, 'Left two'],
        [320, 720, 'Right one'],
        [320, 700, 'Right two'],
      ],
    ]);
    const [page] = await extractText(FILE_TYPES.pdf, pdf);
    expect(page?.text).toBe('Left one\nLeft two\nRight one\nRight two');
  });

  it('rejects a damaged PDF', async () => {
    const damaged = Buffer.from('%PDF-1.4 this is not a PDF');
    await expect(extractText(FILE_TYPES.pdf, damaged)).rejects.toMatchObject({
      code: 'INVALID_FILE',
    });
  });

  it('explains that a PDF without text cannot be used', async () => {
    await expect(extractText(FILE_TYPES.pdf, makePdf([[]]))).rejects.toMatchObject({
      code: 'NO_TEXT',
      message: expect.stringContaining('Scanned'),
    });
  });
});

describe('DOCX extraction', () => {
  it('reads paragraphs and tables without a page number', async () => {
    const docx = await makeDocx(['Tom &amp; Co', 'Second'], [
      ['Role', 'Salary'],
      ['Engineer', '50000'],
    ]);
    expect(await extractText(FILE_TYPES.docx, docx)).toEqual([
      { pageNumber: null, text: 'Tom & Co\nSecond\nRole | Salary\nEngineer | 50000' },
    ]);
  });

  it('rejects a damaged DOCX', async () => {
    await expect(
      extractText(FILE_TYPES.docx, Buffer.from('PK\x03\x04word/')),
    ).rejects.toMatchObject({ code: 'INVALID_FILE' });
  });
});

describe('TXT extraction', () => {
  it('reads UTF-8, including Tamil', async () => {
    const [page] = await extractText(FILE_TYPES.txt, Buffer.from('வணக்கம்\r\nhello'));
    expect(page).toEqual({ pageNumber: null, text: 'வணக்கம்\nhello' });
  });

  it('reads UTF-16 saved by Windows Notepad', async () => {
    const [page] = await extractText(FILE_TYPES.txt, Buffer.from('﻿hello', 'utf16le'));
    expect(page?.text).toBe('hello');
  });

  it('rejects text that is not valid UTF-8', async () => {
    await expect(
      extractText(FILE_TYPES.txt, Buffer.from([0x63, 0xe9, 0x20])),
    ).rejects.toMatchObject({ code: 'INVALID_FILE' });
  });

  it('rejects a file with only spaces', async () => {
    await expect(extractText(FILE_TYPES.txt, Buffer.from(' \n '))).rejects.toMatchObject({
      code: 'NO_TEXT',
    });
  });
});

describe('file type detection', () => {
  it('accepts matching names and content', async () => {
    expect(detectFileType('A.PDF', makePdf([[]]))).toBe('pdf');
    expect(detectFileType('a.docx', await makeDocx(['x']))).toBe('docx');
    expect(detectFileType('a.txt', Buffer.from('x'))).toBe('txt');
  });

  it.each([
    ['image.png', Buffer.from('x'), 'UNSUPPORTED_FILE_TYPE'],
    ['no-extension', Buffer.from('x'), 'UNSUPPORTED_FILE_TYPE'],
    ['empty.txt', Buffer.alloc(0), 'EMPTY_FILE'],
    ['fake.pdf', Buffer.from('MZ program'), 'INVALID_FILE'],
    ['fake.docx', Buffer.from('PK\x03\x04 other zip'), 'INVALID_FILE'],
    ['fake.txt', Buffer.from([1, 0, 2]), 'INVALID_FILE'],
  ])('rejects %s', (name, content, code) => {
    expect(() => detectFileType(name, content)).toThrow(expect.objectContaining({ code }));
  });
});
