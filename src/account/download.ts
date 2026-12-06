/**
 * Saving a Blob as a file. The data export is fetched with the Authorization header (src/api/client.ts);
 * here the Blob only gets a temporary object URL (blob:...), which holds no token, and that URL is revoked shortly after the click.
 */
export function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  try {
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    a.rel = 'noopener'
    document.body.appendChild(a)
    a.click()
    a.remove()
  } finally {
    // Not synchronously: Safari and older Firefox cancel the download if the URL is gone right after the click.
    setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS)
  }
}

export const REVOKE_DELAY_MS = 1000

/** kursbul-verilerim-YYYY-MM-DD.json (the same name the API suggests; the date is the local one). */
export function exportFileName(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `kursbul-verilerim-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`
}
