import { PrismaClient } from '@prisma/client';
import { searchChunks } from '../src/server/ai/search.ts';

const [query, courseCode, academy = 'atlas'] = process.argv.slice(2);
if (!query || !courseCode) {
  console.error('Usage: npm run ai:search -- "your question" COURSECODE [academy-slug]');
  process.exit(1);
}

const db = new PrismaClient();
try {
  const course = await db.course.findFirst({
    where: { courseCode: courseCode.toUpperCase(), tenant: { slug: academy } },
    select: { id: true, title: true },
  });
  if (!course) throw new Error(`No course ${courseCode} in academy "${academy}".`);
  console.log(`Searching ${course.title} for: ${query}\n`);
  const matches = await searchChunks(db, course.id, query);
  if (!matches.length) console.log('No passages found. Run "npm run ai:index" first.');
  for (const [index, match] of matches.entries()) {
    const where = [match.lessonTitle, match.source, match.heading, match.page && `page ${match.page}`].filter(Boolean).join(' › ');
    console.log(`${index + 1}. distance ${match.distance.toFixed(3)} · ${where}`);
    console.log('   ' + match.text.replace(/\s+/g, ' ').slice(0, 220) + (match.text.length > 220 ? '…' : '') + '\n');
  }
} finally {
  await db.$disconnect();
}
