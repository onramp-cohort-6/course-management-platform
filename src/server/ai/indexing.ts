import { createHash, randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import { embeddingInput, splitIntoChunks, type Chunk, type SourcePage } from './chunking.ts';
import { embed, embeddingModel, toVectorLiteral } from './ollama.ts';
import { extractPdfPages } from './pdf-text.ts';

/** Reads a stored PDF's bytes. The app passes its storage reader; scripts pass their own. */
export type LoadPdf = (storageKey: string) => Promise<Uint8Array>;

export type SourceReport = { name: string; chunks: number; warning?: string };
export type LessonIndexReport = {
  lessonId: string;
  lessonTitle: string;
  courseCode: string;
  sources: SourceReport[];
  embedded: number;
  reused: number;
};

type PlannedChunk = Chunk & { materialId: string | null; input: string; hash: string };

function hashInput(input: string) {
  // The model is part of the hash, so switching models re-embeds everything.
  return createHash('sha256').update(embeddingModel() + '\n' + input).digest('hex');
}

/**
 * Rebuilds one lesson's passages from its text, text materials and PDFs.
 * Embeddings of unchanged passages are reused, so only new or edited text is sent to the model.
 * If a PDF can't be downloaded, this throws and leaves the lesson's existing passages untouched.
 */
export async function indexLesson(db: PrismaClient, lessonId: string, loadPdf: LoadPdf): Promise<LessonIndexReport> {
  const lesson = await db.lesson.findUniqueOrThrow({
    where: { id: lessonId },
    select: {
      id: true, title: true, content: true,
      module: { select: { course: { select: { id: true, tenantId: true, courseCode: true } } } },
      materials: { orderBy: { createdAt: 'asc' }, select: { id: true, title: true, kind: true, textContent: true, storageKey: true } },
    },
  });
  const { course } = lesson.module;

  const planned: PlannedChunk[] = [];
  const sources: SourceReport[] = [];
  const addSource = (materialId: string | null, name: string, pages: SourcePage[], emptyWarning?: string) => {
    const chunks = splitIntoChunks(pages);
    for (const chunk of chunks) {
      const input = embeddingInput(chunk, lesson.title);
      planned.push({ ...chunk, materialId, input, hash: hashInput(input) });
    }
    sources.push({ name, chunks: chunks.length, ...(chunks.length ? {} : emptyWarning ? { warning: emptyWarning } : {}) });
  };

  addSource(null, 'Lesson text', [{ text: lesson.content, page: null }]);
  for (const material of lesson.materials) {
    if (material.kind === 'TEXT') {
      addSource(material.id, material.title, [{ text: material.textContent ?? '', page: null }]);
    } else if (material.storageKey) {
      const pages = await extractPdfPages(await loadPdf(material.storageKey));
      addSource(material.id, material.title, pages.map((text, index) => ({ text, page: index + 1 })),
        'No readable text found. It may be a scanned PDF.');
    }
  }

  const hashes = [...new Set(planned.map(chunk => chunk.hash))];
  const stored = hashes.length ? await db.$queryRaw<{ contentHash: string; embedding: string }[]>`
    SELECT DISTINCT ON ("contentHash") "contentHash", embedding::text AS embedding
    FROM "ContentChunk" WHERE "contentHash" = ANY(${hashes}) AND embedding IS NOT NULL` : [];
  const vectors = new Map(stored.map(row => [row.contentHash, row.embedding]));

  const missing = planned.filter((chunk, index) =>
    !vectors.has(chunk.hash) && planned.findIndex(other => other.hash === chunk.hash) === index);
  const fresh = await embed(missing.map(chunk => chunk.input));
  missing.forEach((chunk, index) => vectors.set(chunk.hash, toVectorLiteral(fresh[index])));

  await db.$transaction(async (tx) => {
    await tx.contentChunk.deleteMany({ where: { lessonId: lesson.id } });
    for (const [position, chunk] of planned.entries()) {
      await tx.$executeRaw`
        INSERT INTO "ContentChunk"
          ("id", "tenantId", "courseId", "lessonId", "materialId", "position", "heading", "page", "text", "contentHash", "embedding")
        VALUES (${randomUUID()}, ${course.tenantId}, ${course.id}, ${lesson.id}, ${chunk.materialId}, ${position},
          ${chunk.heading}, ${chunk.page}, ${chunk.text}, ${chunk.hash}, ${vectors.get(chunk.hash)}::vector)`;
    }
  });

  return {
    lessonId: lesson.id, lessonTitle: lesson.title, courseCode: course.courseCode, sources,
    embedded: missing.length, reused: planned.length - missing.length,
  };
}

/** Indexes every lesson. One failing lesson is reported and does not stop the others. */
export async function indexAll(
  db: PrismaClient, loadPdf: LoadPdf,
  onLesson: (result: { report: LessonIndexReport } | { lessonId: string; lessonTitle: string; error: string }) => void,
) {
  const lessons = await db.lesson.findMany({
    orderBy: [{ module: { course: { courseCode: 'asc' } } }, { module: { position: 'asc' } }, { position: 'asc' }],
    select: { id: true, title: true },
  });
  for (const lesson of lessons) {
    try {
      onLesson({ report: await indexLesson(db, lesson.id, loadPdf) });
    } catch (error) {
      onLesson({ lessonId: lesson.id, lessonTitle: lesson.title, error: error instanceof Error ? error.message : String(error) });
    }
  }
  return lessons.length;
}
