import { t } from '@/i18n'

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024

/** Quick check before an upload (the API checks the file's content again). Returns a message, or null when it looks fine. */
export function checkImageFile(file: Pick<File, 'size' | 'type'>): string | null {
  if (file.type !== 'image/jpeg' && file.type !== 'image/png') return t.errors.byCode.UNSUPPORTED_IMAGE_TYPE ?? t.errors.generic
  if (file.size > MAX_IMAGE_BYTES) return t.errors.byCode.FILE_TOO_LARGE ?? t.errors.generic
  if (file.size === 0) return t.errors.byCode.FILE_REQUIRED ?? t.errors.generic
  return null
}
