/**
 * Fetch a file from the API and save it (the Excel exports of Yoklama, and later Aidat and Malzeme). The request goes through
 * src/api/client.ts, so the token is in the Authorization header and never in the address; the Blob only gets a temporary
 * object URL, which holds no token and is revoked after the click (src/account/download.ts).
 */
import { saveBlob } from '@/account/download'
import { apiFile } from './client'

/** Downloads `path` and returns the name the file was saved under (the API's name, or `fallbackName` when it sent none). */
export async function downloadFile(path: string, fallbackName: string): Promise<string> {
  const { blob, fileName } = await apiFile(path)
  const name = fileName ?? fallbackName
  saveBlob(blob, name)
  return name
}
