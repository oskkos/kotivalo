import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { parse } from 'yaml'

const DIR = '.github/workflows'

describe('GitHub workflows', () => {
  // By default actions/checkout leaves the job's token in .git/config, where
  // every later step (a dependency's install script, a test) can read it.
  test.each(readdirSync(DIR))('%s keeps no token after checkout', (file) => {
    const steps = readFileSync(`${DIR}/${file}`, 'utf8').split(/^\s*- (?=\w)/m)
    const open = steps
      .filter((step) => step.includes('actions/checkout@'))
      .filter((step) => !step.includes('persist-credentials: false'))
    expect(open).toEqual([])
  })

  // The staging token can change production's database too, and the job installs the
  // dependencies of a pull request that isn't merged yet.
  test('staging.yml gives its token only to the steps that call Cloudflare', () => {
    const { jobs } = parse(readFileSync(`${DIR}/staging.yml`, 'utf8')) as {
      jobs: Record<string, { steps: { name?: string }[] }>
    }
    const withToken = (value: unknown) =>
      JSON.stringify(value).includes('CLOUDFLARE_STAGING_TOKEN')
    const holders = Object.values(jobs).flatMap(({ steps, ...job }) => [
      ...(withToken(job) ? ['a whole job'] : []),
      ...steps.filter(withToken).map((step) => step.name),
    ])
    expect(holders).toEqual([
      'Start the database over',
      'Copy the demo files',
      'Deploy',
    ])
  })
})

function read(file: string) {
  return parse(readFileSync(`${DIR}/${file}`, 'utf8')) as {
    on: Record<string, unknown>
    jobs: Record<string, { steps: { name?: string }[] }>
  }
}

describe('The demo starts over every night', () => {
  test("The demo's token stays with the steps that call Cloudflare", () => {
    const withToken = (value: unknown) =>
      JSON.stringify(value).includes('CLOUDFLARE_DEMO_TOKEN')
    const holders = Object.values(read('demo.yml').jobs).flatMap(
      ({ steps, ...job }) => [
        ...(withToken(job) ? ['a whole job'] : []),
        ...steps.filter(withToken).map((step) => step.name),
      ],
    )
    expect(holders).toEqual([
      'Start the database over',
      'Copy the demo files',
      'Deploy',
    ])
  })

  test('The demo is deployed nightly from develop', () => {
    const { on } = read('demo.yml')
    expect(Object.keys(on).sort()).toEqual(['schedule', 'workflow_dispatch'])
    // Once a day; a schedule runs on the default branch, develop.
    expect(on.schedule).toEqual([{ cron: '17 1 * * *' }])
  })
})
