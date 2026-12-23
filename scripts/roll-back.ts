// CI's deploy job (scripts/ci/roll-back.ts):
//   node scripts/roll-back.ts current: the version production runs, as the
//     step's output `version`
//   node scripts/roll-back.ts to <version> <message>: back to that version
import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { deployedVersion, rollBack } from './ci/roll-back.ts'

const [action, version, message] = process.argv.slice(2)
const deps = {
  wrangler: (args: string[]) =>
    execFileSync('pnpm', ['exec', 'wrangler', ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
    }),
  sleep: (ms: number) => sleep(ms),
}

if (action === 'current') {
  const current = await deployedVersion(deps)
  console.log(`Production runs ${current}`)
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `version=${current}\n`)
  }
} else if (action === 'to' && version && message) {
  await rollBack(deps, version, message)
  console.log(`Production is back on ${version}`)
} else {
  console.error(
    'usage: node scripts/roll-back.ts current | to <version> <message>',
  )
  process.exit(1)
}
