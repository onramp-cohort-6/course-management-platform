export const academies = {
  atlas: { name: 'Atlas Academy', student: 'Maya Chen', instructor: 'Lena Ortiz' },
  cedar: { name: 'Cedar Bootcamp', student: 'Sam Park', instructor: 'Noor Haddad' },
} as const;

export type AcademyId = keyof typeof academies;
export type Mode = 'learn' | 'teach';
export type Role = 'Student' | 'Instructor';
export type CourseTone = 'lilac' | 'mint' | 'peach';

export type Material = {
  id: string;
  name: string;
  kind: 'text' | 'pdf';
  excerpt?: string;
  file?: File;
};

export type Lesson = {
  id: string;
  title: string;
  minutes: number;
  body: string;
  materials: Material[];
};

export type Module = { id: string; title: string; lessons: Lesson[] };

export type Course = {
  id: string;
  title: string;
  description: string;
  category: string;
  tone: CourseTone;
  code: string;
  status: 'draft' | 'published';
  modules: Module[];
};

export type Reply = { id: string; author: string; role: Role; body: string };
export type Question = Reply & { answered: boolean; replies: Reply[] };

export type AcademyState = {
  courses: Course[];
  enrollments: Record<string, string[]>;
  questions: Record<string, Question[]>;
};

const retryNote = 'Idempotency means repeating the same request has the same intended effect as making it once. A client can retry an idempotent request after a timeout without repeating the intended change. For example, setting a profile name twice leaves the same final name.';

function lesson(id: string, title: string, minutes: number, body: string, materials: Material[] = []): Lesson {
  return { id, title, minutes, body, materials };
}

const javascript: Course = {
  id: 'javascript-foundations',
  title: 'JavaScript Foundations',
  description: 'Build a practical foundation in JavaScript, from values and variables to reusable functions and working with data.',
  category: 'Development',
  tone: 'lilac',
  code: 'JS101',
  status: 'published',
  modules: [
    {
      id: 'getting-started',
      title: 'Getting started',
      lessons: [
        lesson('values', 'Values and types', 8, 'JavaScript represents information with values. Strings hold text, numbers represent quantities, and booleans capture whether a condition is true or false.\n\nTry using typeof to inspect each value before you use it in an expression.'),
        lesson('variables', 'Variables and expressions', 10, 'Use const when a binding will keep the same value and let when it needs to change. Choose names that describe what each value represents.\n\nTry combining two strings with a template literal and adding two numbers with the + operator.'),
      ],
    },
    {
      id: 'working-with-data',
      title: 'Working with data',
      lessons: [
        lesson('objects-and-functions', 'Objects and functions', 12, 'Objects bring related values together under named properties. A student object might hold a name, an enrollment date, and a list of completed lessons.\n\nFunctions turn a repeatable task into a named operation. They can receive inputs and return a result. Keep a function focused on one task so that you can see how its output depends on its inputs.\n\nTry writing a function that reads a student object and returns a short greeting using its name property.', [
          { id: 'objects-notes', name: 'Objects and functions · class notes', kind: 'text', excerpt: 'Objects group related values using named properties. Functions package a repeatable operation and can turn input values into a result.' },
        ]),
        lesson('arrays', 'Working with arrays', 14, 'An array keeps values in order. Use map to transform each element and filter to keep only elements that pass a test.\n\nTry filtering a course outline to include just the lessons you have completed.'),
        lesson('practice', 'Practice with course data', 18, 'Make a list of lessons and give each lesson a title and completion status. Write a function that counts completed lessons and returns a progress percentage.'),
      ],
    },
  ],
};

const productDesign: Course = {
  id: 'product-design-basics',
  title: 'Product Design Basics',
  description: 'Turn a real user need into a clear, testable product experience.',
  category: 'Design',
  tone: 'mint',
  code: 'DES101',
  status: 'published',
  modules: [{
    id: 'discovery', title: 'Discover and define', lessons: [
      lesson('user-needs', 'Finding the user need', 10, 'Start by observing how people solve a problem today. Write down who encounters the problem, what gets in their way, and what outcome they need.'),
      lesson('flows', 'Mapping a user flow', 12, 'Sketch the steps a user takes from their first decision to a successful outcome. Add a recovery step anywhere a choice or input can go wrong.'),
      lesson('prototype', 'Testing a prototype', 15, 'Give a participant a goal and watch how they reach it. Record where they hesitate and use that evidence to choose your next change.'),
    ],
  }],
};

const git: Course = {
  id: 'git-essentials',
  title: 'Git Essentials',
  description: 'Build the confidence to track changes and review work with a team.',
  category: 'Tools',
  tone: 'peach',
  code: 'GIT101',
  status: 'published',
  modules: [{
    id: 'collaboration', title: 'Collaborating with Git', lessons: [
      lesson('commits', 'Making a commit', 8, 'A commit records a snapshot of staged changes. Read the staged diff before committing, then write a message that describes the purpose of the change.'),
      lesson('branches', 'Working with branches', 10, 'A branch lets you work on a change without interrupting other work. Create it from a current base, make focused commits, and open a review when the change is ready.'),
    ],
  }],
};

const webApis: Course = {
  id: 'web-apis',
  title: 'Web APIs 101',
  description: 'Learn how web clients communicate, interpret responses, and safely retry requests.',
  category: 'Development',
  tone: 'lilac',
  code: 'API101',
  status: 'draft',
  modules: [{
    id: 'http-fundamentals',
    title: 'HTTP fundamentals',
    lessons: [
      lesson('http-and-retries', 'HTTP requests and retries', 11, 'A client uses an HTTP request to ask a server for data or to change something. The method communicates the intended action. A response status tells the client how the request was handled.\n\nWhen a connection times out, the client might never see the response. It can still be possible that the server already applied the request. Consider the intended effect of a repeated request before retrying.\n\nRead the course notes and compare setting a profile name with creating a new purchase.', [
        { id: 'http-retry-notes', name: 'HTTP methods and retries · class notes', kind: 'text', excerpt: retryNote },
      ]),
      lesson('response-codes', 'Reading response codes', 9, 'HTTP responses use status codes to summarize what happened. A 2xx response means the request succeeded. A 4xx response points to a problem with the request and a 5xx response points to a problem on the server.\n\nTry choosing how a client should react to a missing resource, an expired session, and a temporarily unavailable server.'),
    ],
  }],
};

const css: Course = {
  id: 'css-layouts',
  title: 'CSS Layouts',
  description: 'Build flexible interfaces with CSS Grid and Flexbox.',
  category: 'Frontend',
  tone: 'mint',
  code: 'CSS101',
  status: 'published',
  modules: [{
    id: 'modern-layout', title: 'Modern layout', lessons: [
      lesson('grid', 'Thinking in grids', 12, 'Grid gives you control of rows and columns together. Define the tracks the layout needs, then place items in them or let the browser flow items into available space.'),
      lesson('flexbox', 'Aligning with Flexbox', 10, 'Flexbox lays out items along one main axis. Use justify-content along that axis and align-items along the cross axis.'),
    ],
  }],
};

export const initialAcademies: Record<AcademyId, AcademyState> = {
  atlas: {
    courses: [javascript, productDesign, git, webApis],
    enrollments: { [javascript.id]: ['values', 'variables'], [productDesign.id]: ['user-needs'], [git.id]: ['commits', 'branches'] },
    questions: {
      [javascript.id]: [{
        id: 'object-practice', author: 'Omar Said', role: 'Student',
        body: 'Can we use an array as a property on a student object?', answered: true,
        replies: [{ id: 'object-practice-reply', author: 'Lena Ortiz', role: 'Instructor', body: 'Yes. A completedLessons property could hold an array of lesson IDs.' }],
      }],
    },
  },
  cedar: {
    courses: [css],
    enrollments: { [css.id]: ['grid'] },
    questions: {
      [css.id]: [{
        id: 'grid-question', author: 'Sam Park', role: 'Student', body: 'When should I reach for Grid?', answered: false, replies: [],
      }],
    },
  },
};

export function isAcademyId(value: string): value is AcademyId {
  return Object.hasOwn(academies, value);
}

export function isMode(value: string): value is Mode {
  return value === 'learn' || value === 'teach';
}

export function workspaceUrl(academy: AcademyId, mode: Mode, courseId?: string, options?: { lesson?: string; view?: 'discussion' }) {
  const path = courseId ? `/${academy}/${mode}/${courseId}` : `/${academy}/${mode}`;
  const query = new URLSearchParams();
  if (options?.lesson) query.set('lesson', options.lesson);
  if (options?.view) query.set('view', options.view);
  return query.size ? `${path}?${query}` : path;
}

export function courseLessons(course: Course) {
  return course.modules.flatMap((module) => module.lessons);
}

export function getProgress(lessons: Lesson[], completed: string[]) {
  const total = lessons.length;
  const count = lessons.filter((item) => completed.includes(item.id)).length;
  return { count, total, percent: total ? Math.floor(count * 100 / total) : 0 };
}

const examples = [
  { materialId: 'http-retry-notes', question: 'What makes an HTTP request idempotent?' },
  { materialId: 'objects-notes', question: 'How are objects and functions different?' },
];

export function assistantExample(course: Course) {
  const materials = courseLessons(course).flatMap((item) => item.materials);
  for (const example of examples) {
    const material = materials.find((item) => item.id === example.materialId && item.excerpt);
    if (material) return { question: example.question, material };
  }
}
