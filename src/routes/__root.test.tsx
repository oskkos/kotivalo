import { beforeEach, describe, expect, test, vi } from 'vitest'
import { getDeployment } from '#/features/staging/functions'

vi.mock('#/features/staging/functions', () => ({ getDeployment: vi.fn() }))

/** The root route of a page that was just loaded. */
async function rootOptions() {
  vi.resetModules()
  const { Route } = await import('./__root')
  const { loader, shouldReload } = Route.options as unknown as {
    loader: () => Promise<unknown>
    shouldReload: (context: { preload: boolean }) => boolean | undefined
  }
  return { loader, shouldReload }
}

beforeEach(() => {
  vi.mocked(getDeployment).mockReset()
})

describe('The band names the demo and the role', () => {
  test('outside the demo the deployment is read once', async () => {
    vi.mocked(getDeployment).mockResolvedValue({
      environment: 'production',
      build: '',
    })
    const { loader, shouldReload } = await rootOptions()
    await loader()

    expect(shouldReload({ preload: false })).toBeUndefined()
    await loader()
    expect(getDeployment).toHaveBeenCalledTimes(1)
  })

  test('in the demo the role is read again on a navigation', async () => {
    vi.mocked(getDeployment)
      .mockResolvedValueOnce({
        environment: 'demo',
        build: '',
        role: 'annika',
      })
      .mockResolvedValueOnce({
        environment: 'demo',
        build: '',
        role: 'oskari',
      })
    const { loader, shouldReload } = await rootOptions()
    await loader()

    expect(shouldReload({ preload: true })).toBeUndefined()
    expect(shouldReload({ preload: false })).toBe(true)
    expect(await loader()).toMatchObject({ role: 'oskari' })
  })
})
