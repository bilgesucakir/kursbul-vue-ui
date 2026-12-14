/**
 * The few Cloudflare Workers types the worker uses. Written by hand so no extra package is needed
 * (`@cloudflare/workers-types` is not installed). Only what worker/index.ts touches.
 */
export {}

declare global {
  interface Fetcher {
    fetch(input: Request | string, init?: RequestInit): Promise<Response>
  }

  interface ExecutionContext {
    waitUntil(promise: Promise<unknown>): void
  }

  interface CacheStorage {
    readonly default: Cache
  }

  interface RewriterElement {
    setAttribute(name: string, value: string): RewriterElement
    setInnerContent(content: string, options?: { html?: boolean }): RewriterElement
    append(content: string, options?: { html?: boolean }): RewriterElement
  }

  interface RewriterElementHandler {
    element?(element: RewriterElement): void | Promise<void>
  }

  class HTMLRewriter {
    on(selector: string, handlers: RewriterElementHandler): HTMLRewriter
    transform(response: Response): Response
  }
}
