// The deployment the app runs in, for the band staging shows (openspec:
// staging) and for the open demo (openspec: public-demo). Public: it names no
// user; in the demo it also tells the role in the visitor's own cookie.
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { demoRoleFromCookies, type DemoRole } from '#/lib/demo'
import { isDemo } from '#/server/platform/demo.server'
import { deployment } from '#/server/platform/version.server'

export const getDeployment = createServerFn({ method: 'GET' }).handler(
  (): { environment: string; build: string; role?: DemoRole } => {
    if (!isDemo()) {
      return deployment()
    }
    return {
      ...deployment(),
      environment: 'demo',
      role: demoRoleFromCookies(getRequest().headers.get('cookie') ?? ''),
    }
  },
)
