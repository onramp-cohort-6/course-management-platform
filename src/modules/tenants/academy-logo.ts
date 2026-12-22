export const maxLogoBytes = 2 * 1024 * 1024;
export const logoMimeTypes = ['image/png', 'image/jpeg', 'image/webp'];

export function logoFileError(file: File) {
  if (file.size === 0 || file.size > maxLogoBytes) return 'Choose a logo up to 2 MB.';
  if (!logoMimeTypes.includes(file.type)) return 'Choose a PNG, JPEG, or WebP image.';
  return null;
}
