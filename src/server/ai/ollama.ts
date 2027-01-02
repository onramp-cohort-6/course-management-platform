export const EMBEDDING_DIMENSIONS = 1024;
const BATCH_SIZE = 16;

export class EmbeddingUnavailableError extends Error {}

export function embeddingModel() {
  return process.env.OLLAMA_EMBED_MODEL?.trim() || 'bge-m3';
}

function ollamaUrl() {
  return (process.env.OLLAMA_URL?.trim() || 'http://127.0.0.1:11434').replace(/\/+$/, '');
}

async function embedBatch(input: string[]): Promise<number[][]> {
  const base = ollamaUrl();
  let response: Response;
  try {
    response = await fetch(base + '/api/embed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: embeddingModel(), input }),
      signal: AbortSignal.timeout(120_000),
    });
  } catch {
    throw new EmbeddingUnavailableError(`Could not reach Ollama at ${base}. Start it with "ollama serve".`);
  }
  if (!response.ok) {
    const detail = (await response.text().catch(() => '')).slice(0, 200);
    throw new EmbeddingUnavailableError(`Ollama returned ${response.status}. ${detail}`.trim());
  }
  const body = await response.json() as { embeddings?: unknown };
  const embeddings = body.embeddings;
  if (!Array.isArray(embeddings) || embeddings.length !== input.length ||
      embeddings.some(vector => !Array.isArray(vector) || vector.length !== EMBEDDING_DIMENSIONS)) {
    throw new EmbeddingUnavailableError(
      `Ollama returned unexpected embeddings. "${embeddingModel()}" must produce ${EMBEDDING_DIMENSIONS} numbers per text.`);
  }
  return embeddings as number[][];
}

/** Turns each text into an embedding: a list of numbers that describes its meaning. */
export async function embed(texts: string[]): Promise<number[][]> {
  const vectors: number[][] = [];
  for (let start = 0; start < texts.length; start += BATCH_SIZE) {
    vectors.push(...await embedBatch(texts.slice(start, start + BATCH_SIZE)));
  }
  return vectors;
}

/** pgvector's text format, for use as `${toVectorLiteral(vector)}::vector` in raw SQL. */
export function toVectorLiteral(vector: number[]) {
  if (!vector.every(Number.isFinite)) throw new EmbeddingUnavailableError('Embedding contains invalid numbers.');
  return '[' + vector.join(',') + ']';
}
