// TanStack Start's global setup:
// - Server functions are same-origin calls only: a call from another site is
//   refused with 403 (Sec-Fetch-Site, then Origin, then Referer). Session
//   cookies are SameSite=Lax, which already stops cross-site POSTs; this
//   covers GETs and browsers that don't send SameSite.
// - Every server function call from the browser carries the page's trace
//   (src/lib/trace.ts), so the server's log lines for it share the browser's
//   trace id.
// - In the open demo every call that would change something is refused before
//   it runs (src/features/demo/refusal.ts).
import {
  createCsrfMiddleware,
  createMiddleware,
  createStart,
} from '@tanstack/react-start'
import { browserTraceId, traceparent } from '#/lib/trace'

const traceMiddleware = createMiddleware({ type: 'function' }).client(
  ({ next }) => {
    const traceId = browserTraceId()
    return next(
      traceId === undefined
        ? {}
        : { headers: { traceparent: traceparent(traceId) } },
    )
  },
)

const demoMiddleware = createMiddleware({ type: 'function' }).server(
  async ({ next, method, serverFnMeta }) => {
    // Imported on use: these need the Workers runtime, and the client build
    // keeps none of this body.
    const [{ refuseInDemo }, { isDemo }, { getRequestContext }, server] =
      await Promise.all([
        import('#/features/demo/refuse.server'),
        import('#/server/platform/demo.server'),
        import('#/server/platform/context.server'),
        import('@tanstack/react-start/server'),
      ])
    refuseInDemo(
      {
        demo: isDemo(),
        method,
        name: serverFnMeta.name,
        cookie: server.getRequest().headers.get('cookie') ?? '',
      },
      getRequestContext().log,
    )
    return next()
  },
)

const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === 'serverFn',
})

export const startInstance = createStart(() => ({
  requestMiddleware: [csrfMiddleware],
  functionMiddleware: [traceMiddleware, demoMiddleware],
}))
