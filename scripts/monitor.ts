// node scripts/monitor.ts: the production monitor (README, "Alerts"), run
// every hour by .github/workflows/monitor.yml. It runs the checks
// (monitor/checks.ts), decides what to do with the alert issues
// (monitor/decide.ts), applies it, and fails the run when something new
// needs attention, which GitHub emails to the workflow's author.
import { appendFileSync } from 'node:fs'
import { setTimeout } from 'node:timers/promises'
import { runChecks } from './monitor/checks.ts'
import {
  decide,
  isSimulatable,
  simulate,
  type Action,
} from './monitor/decide.ts'
import { gitHub } from './monitor/github.ts'

function required(name: string) {
  const value = process.env[name]
  if (!value) {
    console.error(`${name} is not set`)
    process.exit(1)
  }
  return value
}

const token = required('MONITOR_CLOUDFLARE_TOKEN')
const accountId = required('CLOUDFLARE_ACCOUNT_ID')
const github = gitHub({
  fetch,
  token: required('GITHUB_TOKEN'),
  repository: required('GITHUB_REPOSITORY'),
})
// The dispatch input; empty on a schedule.
const simulated = process.env.MONITOR_SIMULATE ?? ''
if (simulated && !isSimulatable(simulated)) {
  console.error(`MONITOR_SIMULATE: unknown check ${simulated}`)
  process.exit(1)
}

const now = new Date()
let results = await runChecks({
  fetch,
  sleep: (ms) => setTimeout(ms),
  now,
  accountId,
  token,
})
if (simulated && isSimulatable(simulated)) {
  results = simulate(results, simulated)
}
const { actions, failed } = decide(results, await github.listOpenAlerts(), now)

async function apply(action: Action) {
  switch (action.type) {
    case 'open': {
      const number = await github.create(action)
      return `opened #${String(number)}`
    }
    case 'update':
      await github.edit(action.number, action)
      return `updated #${String(action.number)}`
    case 'close':
      await github.comment(action.number, action.comment)
      await github.close(action.number)
      return `closed #${String(action.number)}`
  }
}

const done = new Map<string, string>()
for (const action of actions) {
  done.set(action.kind, await apply(action))
}

const lines = [
  '| Check | Result | Issue |',
  '| --- | --- | --- |',
  ...results.map((result) => {
    const kind =
      result.status === 'unknown' ? `cannot-check:${result.check}` : result.kind
    const outcome =
      result.status === 'unknown'
        ? `unknown (${result.reason})`
        : `${result.status}${result.simulated ? ' (simulated)' : ''}`
    return `| ${kind} | ${outcome} | ${done.get(kind) ?? ''} |`
  }),
  ...actions
    .filter((a) => a.kind.startsWith('cannot-check:') && a.type === 'close')
    .map((a) => `| ${a.kind} | answered | ${done.get(a.kind) ?? ''} |`),
]
console.log(lines.join('\n'))
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    `## Production monitor\n\n${lines.join('\n')}\n`,
  )
}
if (failed) {
  console.log('::error::New alert: see the issues labelled alert')
  process.exitCode = 1
}
