// node scripts/smoke-test.ts <origin> <commit>: checks a deployed version
// (scripts/ci/smoke.ts). CI's deploy job runs it after the deploy and rolls
// back when the step's output says `broken=true`.
import { appendFileSync } from 'node:fs'
import { checkWwwRedirect, hasWww, smokeTest } from './ci/smoke.ts'

const [origin, commit] = process.argv.slice(2)
if (!origin || !commit) {
  console.error('usage: node scripts/smoke-test.ts <origin> <commit>')
  process.exit(1)
}
const { verdict, checks } = await smokeTest(origin, commit)
for (const check of checks) {
  console.log(
    `${check.path}: ${String(check.status ?? 'no response')}, version ${check.commit ?? 'not stated'}`,
  )
}
console.log(`Smoke test of ${commit}: ${verdict}`)
// A warning only: the rule lives in the Cloudflare zone, and a rollback
// would not bring it back.
const www = hasWww(origin) ? await checkWwwRedirect(origin) : undefined
if (www && !www.ok) {
  console.log(
    `::warning::www does not redirect permanently to ${origin} (status ${String(www.status ?? 'no response')}, location ${www.location ?? 'none'}): check the zone's redirect rule`,
  )
}
if (process.env.GITHUB_OUTPUT) {
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    `broken=${String(verdict === 'broken')}\n`,
  )
}
if (verdict !== 'ok') {
  process.exitCode = 1
}
