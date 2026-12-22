// Whether a GitHub event deploys to staging, and what (openspec: staging,
// "Deploying a pull request to staging"). Pure, because a condition in the
// workflow's YAML can't be tested; scripts/staging-decide.ts runs it.

/** The part of a `pull_request` event this reads. */
export interface PullRequestEvent {
  pull_request: {
    number: number
    draft: boolean
    user: { login: string }
    head: { sha: string; repo: { full_name: string } | null }
  }
}

export interface Trigger {
  /** GITHUB_EVENT_NAME */
  name: string
  /** The event's JSON (GITHUB_EVENT_PATH). */
  event: unknown
  /** GITHUB_REPOSITORY, `owner/name`. */
  repository: string
  /** GITHUB_REF_NAME and GITHUB_SHA: what a run by hand was started on. */
  refName: string
  sha: string
}

export type Decision =
  | { deploy: true; sha: string; label: string }
  | { deploy: false; reason: 'draft' | 'renovate' | 'fork' }

export function decide(trigger: Trigger): Decision {
  if (trigger.name === 'workflow_dispatch') {
    return { deploy: true, sha: trigger.sha, label: trigger.refName }
  }
  if (trigger.name !== 'pull_request') {
    throw new Error(`staging is not deployed on "${trigger.name}"`)
  }
  const { pull_request: pr } = trigger.event as PullRequestEvent
  // A deleted fork has no repository.
  if (pr.head.repo?.full_name !== trigger.repository) {
    return { deploy: false, reason: 'fork' }
  }
  if (pr.user.login === 'renovate[bot]') {
    return { deploy: false, reason: 'renovate' }
  }
  if (pr.draft) {
    return { deploy: false, reason: 'draft' }
  }
  return {
    deploy: true,
    sha: pr.head.sha,
    label: `PR #${String(pr.number)}`,
  }
}

/** The lines for GITHUB_OUTPUT; `build` is the band's text. */
export function outputLines(decision: Decision): string {
  const values = decision.deploy
    ? {
        deploy: 'true',
        reason: '',
        sha: decision.sha,
        build: `${decision.label} · ${decision.sha.slice(0, 7)}`,
      }
    : { deploy: 'false', reason: decision.reason, sha: '', build: '' }
  return Object.entries(values)
    .map(([name, value]) => `${name}=${value}\n`)
    .join('')
}
