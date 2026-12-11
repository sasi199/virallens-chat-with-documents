import { describe, expect, it } from 'vitest';

import { chunkPages } from '../../src/services/chunking.service.js';

const sentences = (count: number): string =>
  Array.from({ length: count }, (_, i) => `This is sentence number ${i} of the document.`).join(' ');

const chunk = (text: string) => chunkPages([{ pageNumber: null, text }]).map((c) => c.content);

describe('chunking', () => {
  it('keeps short text whole', () => {
    expect(chunk('Hello\nworld')).toEqual(['Hello\nworld']);
  });

  it('never mixes pages', () => {
    const chunks = chunkPages([
      { pageNumber: 1, text: 'One' },
      { pageNumber: 2, text: '' },
      { pageNumber: 3, text: 'Three' },
    ]);
    expect(chunks).toEqual([
      { pageNumber: 1, content: 'One' },
      { pageNumber: 3, content: 'Three' },
    ]);
  });

  it.each([
    ['one long paragraph', sentences(300)],
    ['many lines', sentences(300).replaceAll('. ', '.\n')],
    ['no spaces at all', 'x'.repeat(10_000)],
  ])('splits %s into bounded chunks', (_name, text) => {
    const chunks = chunk(text);
    expect(chunks.length).toBeGreaterThan(5);
    for (const content of chunks) expect(content.length).toBeLessThanOrEqual(1200);
  });

  it('loses no sentence', () => {
    const all = chunk(sentences(300)).join('\n');
    for (let i = 0; i < 300; i += 1) expect(all).toContain(`sentence number ${i} `);
  });

  it('overlaps neighbouring chunks', () => {
    const [first = '', second = ''] = chunk(sentences(100).replaceAll('. ', '.\n'));
    const lastLine = first.split('\n').at(-1);
    expect(second).toContain(lastLine);
  });

  it('repeats the header row when a table is split', () => {
    const rows = Array.from({ length: 200 }, (_, i) => `Employee ${i} | ${i * 100}`);
    const chunks = chunk(['Name | Salary', ...rows].join('\n'));
    expect(chunks.length).toBeGreaterThan(2);
    for (const content of chunks) expect(content.startsWith('Name | Salary')).toBe(true);
  });

  it('handles very long documents', () => {
    expect(() => chunk(sentences(100_000))).not.toThrow();
  });
});
