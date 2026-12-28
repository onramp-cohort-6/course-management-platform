export function teachingCoursePath(academy: string, courseId?: string) {
  const home = `/teach/${encodeURIComponent(academy)}`;
  return courseId ? `${home}/${encodeURIComponent(courseId)}` : home;
}
