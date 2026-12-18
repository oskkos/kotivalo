// The origin the page is served from (`https://kotivalo.app`, or the local
// address in development and tests): the request's on the server, the
// browser's in the browser. Canonical and Open Graph URLs are built from it.
import { createIsomorphicFn } from '@tanstack/react-start'
import { getRequestUrl } from '@tanstack/react-start/server'

export const requestOrigin: () => string = createIsomorphicFn()
  .server(() => getRequestUrl().origin)
  .client(() => location.origin)
