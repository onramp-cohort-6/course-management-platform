import { extractText } from 'unpdf';

/** Returns the text of each PDF page, in order. Scanned PDFs without a text layer give empty pages. */
export async function extractPdfPages(bytes: Uint8Array): Promise<string[]> {
  const { text } = await extractText(bytes, { mergePages: false });
  return text;
}
