import type { ExtractedPage, TextChunk } from '../types/document.js';

// About 300 tokens: small enough for precise citations, far below the embedding model's limit.
const MAX_CHARS = 1200;
const OVERLAP_CHARS = 200;
const MAX_HEADER_CHARS = 300;

interface Unit {
  text: string;
  /** Joins this unit to the one before it. */
  separator: '\n' | ' ';
}

const isTableRow = (text: string): boolean => text.includes(' | ');

/** Splits text that is too long for one chunk at sentences, then words, then anywhere. */
function splitLong(text: string): string[] {
  const parts: string[] = [];
  let rest = text;
  while (rest.length > MAX_CHARS) {
    const cut = cutPoint(rest.slice(0, MAX_CHARS));
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

function cutPoint(window: string): number {
  const sentenceEnd = Math.max(...['. ', '! ', '? '].map((mark) => window.lastIndexOf(mark))) + 1;
  const wordEnd = window.lastIndexOf(' ');
  return [sentenceEnd, wordEnd].find((end) => end > MAX_CHARS / 2) ?? MAX_CHARS;
}

function toUnits(text: string): Unit[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .flatMap((line) =>
      splitLong(line).map(
        (part, index): Unit => ({ text: part, separator: index === 0 ? '\n' : ' ' }),
      ),
    );
}

const join = (units: Unit[]): string =>
  units.reduce((text, unit) => (text ? text + unit.separator + unit.text : unit.text), '');

/** The end of a finished chunk, repeated at the start of the next so no sentence loses context. */
function overlapOf(units: Unit[]): Unit[] {
  const overlap: Unit[] = [];
  let length = 0;
  for (const unit of units.toReversed()) {
    length += unit.text.length + 1;
    if (length > OVERLAP_CHARS) break;
    overlap.unshift(unit);
  }
  if (overlap.length > 0) return overlap;

  const tail = units.at(-1)?.text.slice(-OVERLAP_CHARS) ?? '';
  return [{ text: tail.slice(tail.indexOf(' ') + 1), separator: '\n' }];
}

function chunkText(text: string): string[] {
  const chunks: string[] = [];
  let current: Unit[] = [];
  let tableHeader: Unit | undefined;
  let previous: Unit | undefined;

  for (const unit of toUnits(text)) {
    const insideTable = isTableRow(unit.text) && previous !== undefined && isTableRow(previous.text);
    if (!insideTable) tableHeader = isTableRow(unit.text) ? unit : undefined;

    if (current.length > 0 && join([...current, unit]).length > MAX_CHARS) {
      chunks.push(join(current));

      let start = overlapOf(current);
      if (join([...start, unit]).length > MAX_CHARS) start = [];
      // Repeat the header, so rows in later chunks keep their column names.
      const header = insideTable ? tableHeader : undefined;
      if (header && header.text.length <= MAX_HEADER_CHARS && !start.includes(header)) {
        start = [header, ...start];
      }
      current = start;
    }

    current.push(unit);
    previous = unit;
  }

  if (current.length > 0) chunks.push(join(current));
  return chunks;
}

/** Chunks never span pages, so each one can be cited with an exact page number. */
export function chunkPages(pages: ExtractedPage[]): TextChunk[] {
  return pages.flatMap(({ pageNumber, text }) =>
    chunkText(text).map((content) => ({ pageNumber, content })),
  );
}
