export const academiesPath = '/academies';
export const newAcademyPath = `${academiesPath}/new`;

export function academyUrl(slug: string) {
  return `${academiesPath}/${encodeURIComponent(slug)}`;
}
