import { describe, expect, test } from 'vitest'
import { demoRoleResponse } from './demo-role.server'
import { createCaptureLogger } from './logger.server'

const URL = 'http://localhost/api/demo/role'

const post = (role: string, cookie = '') =>
  new Request(URL, {
    method: 'POST',
    headers: { cookie },
    body: new URLSearchParams({ role }),
  })

function setup(demo = true) {
  const { log, lines } = createCaptureLogger()
  return { deps: { log, demo }, lines }
}

describe('Entering the demo without an account', () => {
  test('a role sets a cookie for the browser’s session and opens /', async () => {
    const { deps } = setup()
    const response = await demoRoleResponse(post('annika'), deps)

    expect(response.status).toBe(303)
    expect(response.headers.get('Location')).toBe('/')
    expect(response.headers.get('Set-Cookie')).toBe(
      'kotivalo_demo=annika; Path=/; HttpOnly; Secure; SameSite=Lax',
    )
  })

  test('an unknown role sets no cookie', async () => {
    const { deps, lines } = setup()
    const response = await demoRoleResponse(post('admin'), deps)

    expect(response.status).toBe(400)
    expect(response.headers.get('Set-Cookie')).toBeNull()
    expect(lines).toEqual([])
  })

  test('is not found outside the demo', async () => {
    const { deps } = setup(false)
    const response = await demoRoleResponse(post('annika'), deps)

    expect(response.status).toBe(404)
    expect(response.headers.get('Set-Cookie')).toBeNull()
  })
})

describe('The demo is not indexed and limits requests', () => {
  test('A link can’t choose a role', async () => {
    const { deps } = setup()
    const response = await demoRoleResponse(
      new Request(`${URL}?role=annika`),
      deps,
    )

    expect(response.status).toBe(405)
    expect(response.headers.get('Set-Cookie')).toBeNull()
  })
})

describe("The demo's visits and refused changes are counted", () => {
  test('Entering is counted', async () => {
    const { deps, lines } = setup()

    await demoRoleResponse(post('annika'), deps)
    await demoRoleResponse(post('oskari', 'kotivalo_demo=annika'), deps)

    expect(lines).toEqual([
      expect.objectContaining({
        event: 'demo.entered',
        role: 'annika',
        locale: 'fi',
        choice: 'first',
      }),
      expect.objectContaining({
        event: 'demo.entered',
        role: 'oskari',
        choice: 'change',
      }),
    ])
  })
})
