// Lists the tests without running them: Vitest with `vitest list`, Playwright
// with `playwright test --list`. Skipped and todo tests are left out. Shared
// by the traceability check and the developer docs (scripts/docs/).
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import type { TestCase } from './check.ts'
import { ROOT } from './files.ts'

function run(command: string, args: string[]): string {
  return execFileSync(command, args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'inherit'],
  })
}

interface VitestListed {
  name: string
  file: string
}

export function vitestTests(): TestCase[] {
  const dir = mkdtempSync(join(tmpdir(), 'traceability-'))
  try {
    const out = join(dir, 'vitest.json')
    run('pnpm', ['exec', 'vitest', 'list', `--json=${out}`])
    const listed = JSON.parse(readFileSync(out, 'utf8')) as VitestListed[]
    return listed.map((t) => ({
      runner: 'vitest',
      titlePath: t.name.split(' > '),
      file: relative(ROOT, t.file),
    }))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

interface PlaywrightSuite {
  title: string
  file: string
  specs?: {
    title: string
    file: string
    tests: { expectedStatus: string }[]
  }[]
  suites?: PlaywrightSuite[]
}

export function playwrightTests(): TestCase[] {
  const report = JSON.parse(
    run('pnpm', ['exec', 'playwright', 'test', '--list', '--reporter=json']),
  ) as { suites: PlaywrightSuite[] }
  const tests: TestCase[] = []
  // The top-level suites are files; their titles are not describe blocks.
  const walk = (suite: PlaywrightSuite, path: string[]) => {
    for (const spec of suite.specs ?? []) {
      // test.skip() and test.fixme() are listed with expectedStatus "skipped".
      if (spec.tests.every((t) => t.expectedStatus === 'skipped')) {
        continue
      }
      tests.push({
        runner: 'playwright',
        titlePath: [...path, spec.title],
        file: join('e2e', spec.file),
      })
    }
    for (const child of suite.suites ?? []) {
      walk(child, [...path, child.title])
    }
  }
  for (const file of report.suites) {
    walk(file, [])
  }
  return tests
}

/** Every Vitest and Playwright test, as the runners list them. */
export function listTests(): TestCase[] {
  return [...vitestTests(), ...playwrightTests()]
}
