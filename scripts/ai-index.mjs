import { PrismaClient } from '@prisma/client';
import { indexAll } from '../src/server/ai/indexing.ts';
import { createPdfLoader } from './ai-pdf-loader.mjs';

const db = new PrismaClient();
let embedded = 0, reused = 0, chunks = 0, failed = 0;

try {
  const total = await indexAll(db, createPdfLoader(), (result) => {
    if ('error' in result) {
      failed++;
      console.log(`✗ ${result.lessonTitle}: ${result.error}`);
      return;
    }
    const { report } = result;
    embedded += report.embedded;
    reused += report.reused;
    chunks += report.embedded + report.reused;
    const sources = report.sources.map(s => `${s.name} ${s.chunks}${s.warning ? ` (${s.warning})` : ''}`).join(', ');
    console.log(`✓ ${report.courseCode} · ${report.lessonTitle}: ${sources}`);
  });
  console.log(`\n${total} lessons, ${chunks} passages (${embedded} newly embedded, ${reused} reused)${failed ? `, ${failed} failed` : ''}.`);
  if (failed) process.exitCode = 1;
} finally {
  await db.$disconnect();
}
