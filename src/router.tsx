import { createRouter as createTanStackRouter } from '@tanstack/react-router'
import { definePageLocale } from '#/lib/page-locale'
import { routeTree } from './routeTree.gen'

if (typeof document !== 'undefined') {
  definePageLocale()
}

export function getRouter() {
  const router = createTanStackRouter({
    routeTree,
    scrollRestoration: true,
    defaultPreload: 'intent',
    defaultPreloadStaleTime: 0,
  })

  return router
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
