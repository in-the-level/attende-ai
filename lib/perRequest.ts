import * as React from "react"

/**
 * `React.cache` (one call per server render) where the runtime has it — Next.js' server React — and the plain
 * function elsewhere (jest, plain Node), where there is no request to share a result with.
 */
export function perRequest<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const cache = (React as { cache?: <F extends (...args: A) => R>(f: F) => F }).cache
  return typeof cache === "function" ? cache(fn) : fn
}
