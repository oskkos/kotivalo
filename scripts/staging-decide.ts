// The staging workflow's first step: whether this event deploys, to
// GITHUB_OUTPUT (scripts/staging/decide.ts). Runs before the dependencies are
// installed, so it imports none.
import { appendFileSync, readFileSync } from 'node:fs'
import { decide, outputLines } from './staging/decide.ts'

const variable = (name: string): string => {
  const value = process.env[name]
  if (!value) {
    throw new Error(`${name} is not set: this runs in GitHub Actions`)
  }
  return value
}

const decision = decide({
  name: variable('GITHUB_EVENT_NAME'),
  event: JSON.parse(readFileSync(variable('GITHUB_EVENT_PATH'), 'utf8')),
  repository: variable('GITHUB_REPOSITORY'),
  refName: variable('GITHUB_REF_NAME'),
  sha: variable('GITHUB_SHA'),
})
appendFileSync(variable('GITHUB_OUTPUT'), outputLines(decision))
console.log(
  decision.deploy
    ? `Deploying ${decision.label} at ${decision.sha} to staging`
    : `Not deployed to staging: ${decision.reason}`,
)
