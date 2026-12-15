import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'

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
})
