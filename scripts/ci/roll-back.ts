// Rolling production back when the smoke test finds the new version broken
// (.github/workflows/ci.yml, job "deploy"). The version to return to is read
// before the deploy and named in the rollback, so a retry is safe: without an
// id Wrangler chooses it itself, and may not choose the same one twice. A
// single request to Cloudflare can fail (it did in the drill of #263), and a
// rollback counts as done only when the version is the deployed one.

export interface RollBackDeps {
  /** Runs Wrangler and answers its output; throws when it fails. */
  wrangler: (args: string[]) => string
  sleep: (ms: number) => Promise<void>
}

export const ATTEMPTS = 3
export const RETRY_MS = 5_000

const PRODUCTION = ['-c', 'wrangler.jsonc', '--env', 'production']

/** Runs `action` until it doesn't throw, at most `ATTEMPTS` times. */
async function retried<T>(
  { sleep }: RollBackDeps,
  action: () => T,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return action()
    } catch (error) {
      if (attempt === ATTEMPTS) {
        throw error
      }
      await sleep(RETRY_MS)
    }
  }
}

function readVersion({ wrangler }: RollBackDeps): string {
  const { versions } = JSON.parse(
    wrangler(['deployments', 'status', ...PRODUCTION, '--json']),
  ) as { versions?: { version_id: string; percentage: number }[] }
  const deployed = versions?.find((version) => version.percentage === 100)
  if (!deployed) {
    throw new Error('no version is deployed to all of the traffic')
  }
  return deployed.version_id
}

/** The version that production runs now. */
export const deployedVersion = (deps: RollBackDeps) =>
  retried(deps, () => readVersion(deps))

/** Deploys `version` again and checks that it is the deployed one. */
export async function rollBack(
  deps: RollBackDeps,
  version: string,
  message: string,
): Promise<void> {
  // Without an id Wrangler would choose a version itself.
  if (!version) {
    throw new Error('the version to roll back to is missing')
  }
  await retried(deps, () => {
    deps.wrangler([
      ...['rollback', version, ...PRODUCTION],
      ...['--yes', '--message', message],
    ])
    const current = readVersion(deps)
    if (current !== version) {
      throw new Error(`production still runs ${current}, not ${version}`)
    }
  })
}
