import { describe, expect, it } from 'vitest'
import { isStaleChunkError } from './staleChunk'

describe('isStaleChunkError', () => {
  it('matches the Chrome, Firefox and Safari wordings', () => {
    expect(isStaleChunkError(new TypeError('Failed to fetch dynamically imported module: https://kursbul.app/assets/StudentsView-abc.js'))).toBe(true)
    expect(isStaleChunkError(new TypeError('error loading dynamically imported module'))).toBe(true)
    expect(isStaleChunkError(new TypeError('Importing a module script failed.'))).toBe(true)
    expect(isStaleChunkError(new TypeError("'text/html' is not a valid JavaScript MIME type."))).toBe(true)
    expect(isStaleChunkError(new Error('Unable to preload CSS for /assets/x.css'))).toBe(true)
  })

  it('ignores other errors', () => {
    expect(isStaleChunkError(new Error('Network Error'))).toBe(false)
    expect(isStaleChunkError(undefined)).toBe(false)
  })
})
