import { PrismaClient } from '@prisma/client';

const databaseUrl = new URL(process.env.DATABASE_URL ?? '');
if (!['localhost', '127.0.0.1', '[::1]'].includes(databaseUrl.hostname)) {
  throw new Error('The course seed requires a local PostgreSQL database.');
}

const slug = process.argv[2]?.trim().toLowerCase();
if (!slug) throw new Error('Usage: npm run db:seed-courses -- <academy-slug>');

const retryNote = 'Idempotency means repeating the same request has the same intended effect as making it once. A client can retry an idempotent request after a timeout without repeating the intended change. For example, setting a profile name twice leaves the same final name, but submitting a purchase twice can charge twice.\n\nGET, PUT and DELETE are defined as idempotent. POST usually is not, unless the API accepts an idempotency key that lets the server recognize a repeated request.';

/** Courses are keyed by code; module and lesson keys keep ids stable across runs. */
const courses = [
  {
    code: 'JS101', status: 'PUBLISHED', category: 'Development', title: 'JavaScript Foundations',
    description: 'Build a practical foundation in JavaScript, from values and variables to reusable functions and working with data.',
    modules: [
      { key: 'getting-started', title: 'Getting started', lessons: [
        { key: 'values', title: 'Values and types', minutes: 8, content: 'JavaScript represents information with values. Strings hold text, numbers represent quantities, and booleans capture whether a condition is true or false. There are also two special values: undefined means a value was never assigned, and null means a value is intentionally empty.\n\nEvery value has a type. Use the typeof operator to inspect a value before you use it in an expression: typeof "hello" is "string", typeof 42 is "number", and typeof true is "boolean".\n\nTry using typeof to inspect each value before you use it in an expression.' },
        { key: 'variables', title: 'Variables and expressions', minutes: 10, content: 'A variable gives a name to a value so you can use it later. Use const when a binding will keep the same value and let when it needs to change. Avoid var in new code because its scoping rules are harder to reason about.\n\nChoose names that describe what each value represents, such as completedLessons rather than x.\n\nAn expression combines values and operators to produce a new value. The + operator adds numbers and joins strings. Template literals, written with backticks, let you insert values into text: `Hello, ${name}!`.\n\nTry combining two strings with a template literal and adding two numbers with the + operator.' },
      ] },
      { key: 'working-with-data', title: 'Working with data', lessons: [
        { key: 'objects-and-functions', title: 'Objects and functions', minutes: 12,
          content: 'Objects bring related values together under named properties. A student object might hold a name, an enrollment date, and a list of completed lessons. You read a property with dot notation, such as student.name.\n\nFunctions turn a repeatable task into a named operation. They can receive inputs, called parameters, and return a result. Keep a function focused on one task so that you can see how its output depends on its inputs.\n\nTry writing a function that reads a student object and returns a short greeting using its name property.',
          materials: [{ key: 'notes', title: 'Objects and functions · class notes', text: 'Objects group related values using named properties. Each property has a key and a value, and the value can be any type, including another object or an array.\n\nFunctions package a repeatable operation and can turn input values into a result. A function that only depends on its inputs and has no side effects is called a pure function. Pure functions are easier to test because the same input always gives the same output.\n\nAn object property can also hold a function. Such a function is called a method, for example student.greet().' }] },
        { key: 'arrays', title: 'Working with arrays', minutes: 14, content: 'An array keeps values in order. Each value has an index starting at 0, and the length property tells you how many values the array holds.\n\nUse map to transform each element into a new value, and filter to keep only elements that pass a test. Both return a new array and leave the original unchanged. Use reduce when you need to combine all elements into a single value, such as a total.\n\nTry filtering a course outline to include just the lessons you have completed.' },
        { key: 'practice', title: 'Practice with course data', minutes: 18, content: 'Make a list of lessons and give each lesson a title and completion status. Write a function that counts completed lessons and returns a progress percentage.\n\nRound the percentage down so a course only shows 100% when every lesson is complete. Then group the lessons by module and calculate the progress of each module separately.' },
      ] },
    ],
  },
  {
    code: 'DES101', status: 'PUBLISHED', category: 'Design', title: 'Product Design Basics',
    description: 'Turn a real user need into a clear, testable product experience.',
    modules: [
      { key: 'discovery', title: 'Discover and define', lessons: [
        { key: 'user-needs', title: 'Finding the user need', minutes: 10, content: 'Start by observing how people solve a problem today. Write down who encounters the problem, what gets in their way, and what outcome they need.\n\nAvoid asking people what features they want. Ask them to describe the last time they faced the problem and what they did. Real past behavior is more reliable than predictions about the future.\n\nSummarize the need in one sentence: who, what they are trying to do, and why it matters to them.',
          materials: [{ key: 'interview-guide', title: 'User interview guide', text: 'Open with context: ask the participant about their role and a typical day.\n\nAsk about specific past events: "Tell me about the last time you…". Follow up with "What happened next?" and "Why was that important?".\n\nAvoid leading questions such as "Would you use a tool that…?". Listen more than you speak, and write down exact quotes.' }] },
        { key: 'flows', title: 'Mapping a user flow', minutes: 12, content: 'Sketch the steps a user takes from their first decision to a successful outcome. Each step should name what the user sees and what they do.\n\nAdd a recovery step anywhere a choice or input can go wrong, such as an invalid code or a lost connection. A flow without recovery paths hides the moments where users are most likely to give up.' },
        { key: 'prototype', title: 'Testing a prototype', minutes: 15, content: 'Give a participant a goal and watch how they reach it. Do not explain the interface; the point is to see where it explains itself.\n\nRecord where they hesitate, backtrack or ask for help. Five participants usually reveal the most important problems. Use that evidence to choose your next change.' },
      ] },
    ],
  },
  {
    code: 'GIT101', status: 'PUBLISHED', category: 'Tools', title: 'Git Essentials',
    description: 'Build the confidence to track changes and review work with a team.',
    modules: [
      { key: 'collaboration', title: 'Collaborating with Git', lessons: [
        { key: 'commits', title: 'Making a commit', minutes: 8, content: 'A commit records a snapshot of staged changes. Use git add to choose which changes go into the next commit, and git diff --staged to read exactly what will be recorded.\n\nWrite a message that describes the purpose of the change, not just the files that changed. A good first line is short and written in the imperative, such as "Add course progress bar".' },
        { key: 'branches', title: 'Working with branches', minutes: 10, content: 'A branch lets you work on a change without interrupting other work. Create it from an up-to-date main branch with git switch -c, make focused commits, and push it to the shared repository.\n\nOpen a pull request when the change is ready. Teammates review it, and once it is approved it is merged into main. Pull main regularly so your branch does not drift too far from your team\'s work.' },
      ] },
    ],
  },
  {
    code: 'API101', status: 'DRAFT', category: 'Development', title: 'Web APIs 101',
    description: 'Learn how web clients communicate, interpret responses, and safely retry requests.',
    modules: [
      { key: 'http-fundamentals', title: 'HTTP fundamentals', lessons: [
        { key: 'http-and-retries', title: 'HTTP requests and retries', minutes: 11,
          content: 'A client uses an HTTP request to ask a server for data or to change something. The method communicates the intended action, and the response status tells the client how the request was handled.\n\nWhen a connection times out, the client might never see the response, even though the server already applied the request. Consider the intended effect of a repeated request before retrying.',
          materials: [{ key: 'retry-notes', title: 'HTTP methods and retries · class notes', text: retryNote }] },
      ] },
    ],
  },
];

const db = new PrismaClient();

try {
  const tenant = await db.tenant.findUnique({ where: { slug }, select: { id: true, name: true } });
  if (!tenant) throw new Error(`No academy with slug "${slug}". Create it first.`);

  const instructor = await db.user.upsert({
    where: { email: `instructor@${slug}.local` },
    update: {},
    create: {
      email: `instructor@${slug}.local`, fullName: 'Lena Ortiz', role: 'INSTRUCTOR', tenantId: tenant.id,
      memberships: { create: { tenantId: tenant.id, role: 'INSTRUCTOR' } },
    },
    select: { id: true },
  });

  for (const course of courses) {
    const prefix = `seed-${slug}-${course.code.toLowerCase()}`;
    const fields = {
      title: course.title, description: course.description, category: course.category,
      status: course.status, instructorId: instructor.id,
    };
    const saved = await db.course.upsert({
      where: { tenantId_courseCode: { tenantId: tenant.id, courseCode: course.code } },
      update: fields,
      create: { id: prefix, tenantId: tenant.id, courseCode: course.code, ...fields },
      select: { id: true },
    });

    await db.$transaction(async (tx) => {
      const moduleIds = course.modules.map((module) => `${prefix}-${module.key}`);
      // Remove modules that are no longer part of the seed, then free positions before reassigning them.
      await tx.module.deleteMany({ where: { courseId: saved.id, id: { notIn: moduleIds } } });
      await tx.module.updateMany({ where: { courseId: saved.id }, data: { position: { increment: 1000 } } });

      for (const [moduleIndex, module] of course.modules.entries()) {
        const moduleId = `${prefix}-${module.key}`;
        await tx.module.upsert({
          where: { id: moduleId },
          update: { title: module.title, position: moduleIndex },
          create: { id: moduleId, courseId: saved.id, title: module.title, position: moduleIndex },
        });

        const lessonIds = module.lessons.map((lesson) => `${moduleId}-${lesson.key}`);
        await tx.lesson.deleteMany({ where: { moduleId, id: { notIn: lessonIds } } });
        await tx.lesson.updateMany({ where: { moduleId }, data: { position: { increment: 1000 } } });

        for (const [lessonIndex, lesson] of module.lessons.entries()) {
          const lessonId = `${moduleId}-${lesson.key}`;
          const lessonFields = { title: lesson.title, content: lesson.content, minutes: lesson.minutes, position: lessonIndex, status: 'PUBLISHED' };
          await tx.lesson.upsert({
            where: { id: lessonId },
            update: lessonFields,
            create: { id: lessonId, moduleId, ...lessonFields },
          });

          const materials = lesson.materials ?? [];
          await tx.material.deleteMany({ where: { lessonId, id: { notIn: materials.map((material) => `${lessonId}-${material.key}`) } } });
          for (const material of materials) {
            const materialId = `${lessonId}-${material.key}`;
            const materialFields = { title: material.title, kind: 'TEXT', textContent: material.text, mimeType: 'text/plain' };
            await tx.material.upsert({
              where: { id: materialId },
              update: materialFields,
              create: { id: materialId, lessonId, ...materialFields },
            });
          }
        }
      }
    });
    console.log(`${course.code.padEnd(7)} ${course.status.padEnd(9)} ${course.title}`);
  }
  console.log(`\nSeeded ${courses.length} courses into ${tenant.name}. Students join with the codes above (DRAFT codes are rejected).`);
} finally {
  await db.$disconnect();
}
