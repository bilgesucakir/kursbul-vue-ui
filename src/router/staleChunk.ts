// True when a page file could not be loaded because a newer version of the app was deployed
// while this tab was open (the old file names are gone). Browsers word the error differently.
export function isStaleChunkError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return /dynamically imported module|Importing a module script failed|module script|JavaScript MIME type|Unable to preload CSS/i.test(message)
}
