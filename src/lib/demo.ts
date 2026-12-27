// The open demo's two people (openspec: public-demo).

export const DEMO_ROLES = ['annika', 'oskari'] as const

export type DemoRole = (typeof DEMO_ROLES)[number]

/** The cookie that holds the visitor's role, until the browser is closed. */
export const DEMO_ROLE_COOKIE = 'kotivalo_demo'

export function isDemoRole(value: unknown): value is DemoRole {
  return DEMO_ROLES.some((role) => role === value)
}

/** The role in a `Cookie` header; anything else in the cookie is no one. */
export function demoRoleFromCookies(cookies: string): DemoRole | undefined {
  for (const part of cookies.split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === DEMO_ROLE_COOKIE) {
      const value = rest.join('=')
      return isDemoRole(value) ? value : undefined
    }
  }
  return undefined
}
