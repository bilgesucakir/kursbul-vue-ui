/** The note of an admin action (API doc 23): optional or required, at most 500 characters, trimmed, no personal data. */
export const NOTE_MAX = 500

/** True when the trimmed note is longer than the API accepts (the form refuses it before anything is sent). */
export function noteTooLong(note: string): boolean {
  return note.trim().length > NOTE_MAX
}
