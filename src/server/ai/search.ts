import type { PrismaClient } from '@prisma/client';
import { embed, toVectorLiteral } from './ollama.ts';

export type ChunkMatch = {
  id: string;
  lessonId: string;
  lessonTitle: string;
  materialId: string | null;
  source: string;
  heading: string | null;
  page: number | null;
  text: string;
  /** Cosine distance: 0 means the same meaning, larger means less related. */
  distance: number;
};

/**
 * Finds the passages of one course closest in meaning to the query.
 * This does not check who is asking; callers must check access to the course and lessons first.
 */
export async function searchChunks(db: PrismaClient, courseId: string, query: string, limit = 5): Promise<ChunkMatch[]> {
  const [vector] = await embed([query]);
  return db.$queryRaw<ChunkMatch[]>`
    SELECT c."id", c."lessonId", l."title" AS "lessonTitle", c."materialId",
      COALESCE(m."title", 'Lesson text') AS "source", c."heading", c."page", c."text",
      (c."embedding" <=> ${toVectorLiteral(vector)}::vector)::float8 AS "distance"
    FROM "ContentChunk" c
    JOIN "Lesson" l ON l."id" = c."lessonId"
    LEFT JOIN "Material" m ON m."id" = c."materialId"
    WHERE c."courseId" = ${courseId} AND c."embedding" IS NOT NULL
    ORDER BY "distance"
    LIMIT ${limit}`;
}
