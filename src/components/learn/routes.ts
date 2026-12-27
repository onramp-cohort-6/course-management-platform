export type CourseTone = 'lilac' | 'mint' | 'peach';

const tones: CourseTone[] = ['lilac', 'mint', 'peach'];

export function learnUrl(academy: string, courseId?: string, options?: { lesson?: string }) {
  const path = courseId ? `/learn/${academy}/${encodeURIComponent(courseId)}` : `/learn/${academy}`;
  const query = new URLSearchParams();
  if (options?.lesson) query.set('lesson', options.lesson);
  return query.size ? `${path}?${query}` : path;
}

/** A stable color for a course, derived from its id. */
export function courseTone(courseId: string): CourseTone {
  let hash = 0;
  for (const char of courseId) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return tones[hash % tones.length];
}
