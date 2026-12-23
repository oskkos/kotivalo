import { describe, expect, test } from 'vitest'
import { ATTEMPTS, deployedVersion, rollBack } from './roll-back.ts'

/** Cloudflare with `broken` deployed; the first `failures` rollbacks fail. */
function cloudflare({ failures = 0, ignored = false } = {}) {
  let deployed = 'broken'
  const calls: string[] = []
  return {
    calls,
    rollbacks: () => calls.filter((call) => call.startsWith('rollback')),
    sleep: () => Promise.resolve(),
    wrangler: (args: string[]) => {
      calls.push(args.join(' '))
      if (args[0] === 'rollback') {
        if (failures-- > 0) {
          throw new Error('fetch failed')
        }
        if (!ignored) {
          deployed = args[1]
        }
        return ''
      }
      return JSON.stringify({
        versions: [{ version_id: deployed, percentage: 100 }],
      })
    },
  }
}

describe("production's rollback", () => {
  test('names the version to return to', async () => {
    const deps = cloudflare()
    await rollBack(deps, 'previous', 'Smoke test failed')
    expect(deps.rollbacks()).toEqual([
      'rollback previous -c wrangler.jsonc --env production --yes --message Smoke test failed',
    ])
    expect(await deployedVersion(deps)).toBe('previous')
  })

  test('is tried again when a request fails', async () => {
    const deps = cloudflare({ failures: 2 })
    await rollBack(deps, 'previous', 'message')
    expect(deps.rollbacks()).toHaveLength(3)
  })

  test('fails when the requests keep failing', async () => {
    const deps = cloudflare({ failures: ATTEMPTS })
    await expect(rollBack(deps, 'previous', 'message')).rejects.toThrow(
      'fetch failed',
    )
    expect(deps.rollbacks()).toHaveLength(ATTEMPTS)
  })

  test('fails when the broken version stays deployed', async () => {
    const deps = cloudflare({ ignored: true })
    await expect(rollBack(deps, 'previous', 'message')).rejects.toThrow(
      'production still runs broken, not previous',
    )
  })

  test('does not run without a version', async () => {
    const deps = cloudflare()
    await expect(rollBack(deps, '', 'message')).rejects.toThrow('missing')
    expect(deps.calls).toEqual([])
  })
})
