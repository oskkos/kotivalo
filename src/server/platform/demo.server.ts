// Whether a request runs in the open demo (openspec: public-demo): the demo's
// deployment, or a request with `x-test-demo: <tag>` where the test hooks are
// open, so Playwright can play the demo on the ordinary local build.
import { env } from 'cloudflare:workers'
import { getRequest } from '@tanstack/react-start/server'
import type { DemoRole } from '#/lib/demo'
import { testHooksOpen } from './mailer.server'

/** A test's tag goes into an address, so it is kept to plain characters. */
const TAG = /^[a-z0-9-]{1,40}$/

export interface DemoEnv {
  APP_ENVIRONMENT: string
  EMAIL_TRANSPORT: string
}

/**
 * The tag of the demo this request is in: '' in the demo's deployment, the
 * header's value in a test's demo, `undefined` outside the demo.
 */
export function demoTag(env: DemoEnv, headers: Headers): string | undefined {
  if (env.APP_ENVIRONMENT === 'demo') {
    return ''
  }
  const tag = testHooksOpen(env) ? headers.get('x-test-demo') : null
  return tag !== null && TAG.test(tag) ? tag : undefined
}

/** The address of one of the demo's two people. */
export function demoEmail(role: DemoRole, tag: string): string {
  return `${role}.demo${tag}@example.com`
}

/** Whether the current request is in the demo. */
export function isDemo(): boolean {
  return demoTag(env, getRequest().headers) !== undefined
}
