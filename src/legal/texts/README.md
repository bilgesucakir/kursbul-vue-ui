# Legal texts

These ten Markdown files are shown on the site under `/yasal/...` (Turkish) and `/en/legal/...` (English).

- The source of truth is `kursbul-api/docs/legal` (Turkish in the folder itself, English in `en/`).
- When a text changes there, copy the changed files here **in the same round** (same file names, unchanged).
- Never edit only one side: an edit made here only will be lost, and the API's version number will not match what people read.
- Do not copy the API folder's `README.md` (internal notes).
- The parser (`src/legal/markdown.ts`) knows only the Markdown these files use. A new kind of line or a new `[placeholder]` in a text shows up in the tests (`src/legal/markdown.test.ts`).
