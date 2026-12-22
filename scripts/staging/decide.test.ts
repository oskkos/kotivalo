import { describe, expect, test } from 'vitest'
import {
  decide,
  outputLines,
  type PullRequestEvent,
  type Trigger,
} from './decide.ts'

const SHA = 'b2f669b0c1d2e3f405162738495a6b7c8d9e0f10'

function push(
  overrides: Partial<PullRequestEvent['pull_request']> = {},
  action = 'synchronize',
): Trigger {
  return {
    name: 'pull_request',
    event: {
      action,
      pull_request: {
        number: 297,
        draft: false,
        user: { login: 'oskkos' },
        head: { sha: SHA, repo: { full_name: 'oskkos/kotivalo' } },
        ...overrides,
      },
    },
    repository: 'oskkos/kotivalo',
    // On a pull request these are the merge commit's, which isn't deployed.
    refName: '297/merge',
    sha: 'ffffffffffffffffffffffffffffffffffffffff',
  }
}

describe('Deploying a pull request to staging', () => {
  test('A push to a ready pull request deploys', () => {
    expect(decide(push())).toEqual({
      deploy: true,
      sha: SHA,
      label: 'PR #297',
    })
  })

  test('A draft pull request is not deployed', () => {
    expect(decide(push({ draft: true }))).toEqual({
      deploy: false,
      reason: 'draft',
    })
  })

  test('Marking a draft ready deploys it', () => {
    expect(decide(push({}, 'ready_for_review'))).toMatchObject({
      deploy: true,
      sha: SHA,
    })
  })

  test("Renovate's pull request is not deployed", () => {
    expect(decide(push({ user: { login: 'renovate[bot]' } }))).toEqual({
      deploy: false,
      reason: 'renovate',
    })
  })

  test("A fork's pull request is not deployed", () => {
    for (const repo of [{ full_name: 'someone/kotivalo' }, null]) {
      expect(decide(push({ head: { sha: SHA, repo } }))).toEqual({
        deploy: false,
        reason: 'fork',
      })
    }
  })

  test('A branch deployed by hand', () => {
    expect(
      decide({
        name: 'workflow_dispatch',
        event: {},
        repository: 'oskkos/kotivalo',
        refName: 'feat/x',
        sha: '0d8ee2e',
      }),
    ).toEqual({ deploy: true, sha: '0d8ee2e', label: 'feat/x' })
  })

  test('any other event is a mistake in the workflow', () => {
    expect(() => decide({ ...push(), name: 'push' })).toThrow('"push"')
  })
})

describe('outputLines', () => {
  test("gives the band's text with the short commit", () => {
    expect(outputLines({ deploy: true, sha: SHA, label: 'PR #297' })).toBe(
      `deploy=true\nreason=\nsha=${SHA}\nbuild=PR #297 · b2f669b\n`,
    )
  })

  test('gives the reason when nothing is deployed', () => {
    expect(outputLines({ deploy: false, reason: 'draft' })).toBe(
      'deploy=false\nreason=draft\nsha=\nbuild=\n',
    )
  })
})
