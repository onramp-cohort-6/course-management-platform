export type SourcePage = { text: string; page: number | null };
export type Chunk = { heading: string | null; page: number | null; text: string };

export const MAX_CHUNK_CHARS = 1000;

const BULLET = /^(?:[-*•◦▪]|\d+[.)])\s+/;
const MARKDOWN_HEADING = /^#{1,6}\s+(.+)$/;
const NUMBERED_HEADING = /^\d+(?:\.\d+)*\.?\s+\S.*$/;

function headingOf(line: string): string | null {
  const markdown = MARKDOWN_HEADING.exec(line);
  if (markdown) return markdown[1].trim();
  // "5. Type coercion" style section titles: short, numbered, and not a full sentence.
  if (NUMBERED_HEADING.test(line) && line.length <= 80 && !/[.,;:]$/.test(line)) return line;
  return null;
}

type Paragraph = { heading: string | null; page: number | null; text: string };

function toParagraphs(pages: SourcePage[]): Paragraph[] {
  const paragraphs: Paragraph[] = [];
  let heading: string | null = null;
  let current: Paragraph | null = null;
  const flush = () => {
    if (current?.text.trim()) paragraphs.push({ ...current, text: current.text.trim() });
    current = null;
  };

  for (const { text, page } of pages) {
    for (const rawLine of text.replace(/\r\n?/g, '\n').split('\n')) {
      const line = rawLine.replace(/\s+/g, ' ').trim();
      if (!line) { flush(); continue; }
      const title = headingOf(line);
      if (title) { flush(); heading = title; continue; }
      if (!current) current = { heading, page, text: line };
      // Keep list items on their own lines; join wrapped PDF lines with a space.
      else current.text += (BULLET.test(line) ? '\n' : ' ') + line;
    }
    flush();
  }
  return paragraphs;
}

function splitLongText(text: string, max: number): string[] {
  const sentences = text.split(/(?<=[.!?])\s+/);
  const parts: string[] = [];
  let part = '';
  for (const sentence of sentences) {
    for (let start = 0; start < sentence.length; start += max) {
      const piece = sentence.slice(start, start + max);
      if (part && part.length + 1 + piece.length > max) { parts.push(part); part = piece; }
      else part = part ? part + ' ' + piece : piece;
    }
  }
  if (part) parts.push(part);
  return parts;
}

/**
 * Splits lesson or PDF text into passages of at most `max` characters.
 * Passages never mix two sections, and each one remembers its section heading and starting page.
 */
export function splitIntoChunks(pages: SourcePage[], max = MAX_CHUNK_CHARS): Chunk[] {
  const chunks: Chunk[] = [];
  let open: Chunk | null = null;
  for (const paragraph of toParagraphs(pages)) {
    for (const text of splitLongText(paragraph.text, max)) {
      if (open && open.heading === paragraph.heading && open.text.length + 2 + text.length <= max) {
        open.text += '\n\n' + text;
      } else {
        open = { heading: paragraph.heading, page: paragraph.page, text };
        chunks.push(open);
      }
    }
  }
  return chunks;
}

/** The text we embed: the heading gives a short passage its context. */
export function embeddingInput(chunk: Chunk, sourceTitle: string) {
  return [sourceTitle, chunk.heading, chunk.text].filter(Boolean).join('\n');
}
