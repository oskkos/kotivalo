import { describe, expect, test } from 'vitest'
import {
  checkErrors,
  type CheckResult,
  type CloudflareDeps,
  type Table,
} from './checks'
import {
  CELL_LIMIT,
  decide,
  markerOf,
  SEEN_LIMIT,
  simulate,
  type Action,
} from './decide'

const now = new Date('2026-12-22T05:17:00Z')

const siteDown: CheckResult = {
  check: 'site',
  kind: 'site',
  status: 'fail',
  table: { columns: ['Page', 'Status'], rows: [['/sign-in', '503']] },
}
const sitePass: CheckResult = {
  ...siteDown,
  status: 'pass',
  table: { columns: ['Page', 'Status'], rows: [['/', '200']] },
}
const errorsTable = (...rows: [string, string, number][]): Table => ({
  columns: ['Worker', 'Event', 'Count'],
  rows: rows.map(([w, e, c]) => [w, e, String(c)]),
})
const errors = (...rows: [string, string, number][]): CheckResult => ({
  check: 'errors',
  kind: 'errors',
  status: 'fail',
  table: errorsTable(...rows),
})
const dumpTable = (age: number): Table => ({
  columns: ['Dump', 'Written', 'Age', 'Size'],
  rows: [
    [
      'd1/2026-12-22.sql',
      '2026-12-22 01:00 UTC',
      `${String(age)} hours`,
      '412 KB',
    ],
  ],
})
const backupPass = (age = 3): CheckResult => ({
  check: 'database-backup',
  kind: 'database-backup',
  status: 'pass',
  table: dumpTable(age),
})
const errorsUnknown = (reason = 'status 403'): CheckResult => ({
  check: 'errors',
  kinds: ['errors'],
  status: 'unknown',
  reason,
})

/** An open issue as the monitor itself opened it. */
function opened(number: number, results: CheckResult[], at = now) {
  const action = decide(results, [], at).actions.find((a) => a.type === 'open')
  if (!action) {
    throw new Error('nothing opened')
  }
  return { number, body: action.body, kind: action.kind }
}

const of = (actions: Action[], type: Action['type']) =>
  actions.filter((a) => a.type === type)

describe('One alert issue per failure until it recovers', () => {
  test('A new failure opens an issue and fails the run', () => {
    const { actions, failed } = decide([siteDown], [], now)
    expect(actions).toHaveLength(1)
    expect(actions[0]).toMatchObject({
      type: 'open',
      kind: 'site',
      title: 'Alert: the site is down',
    })
    expect(markerOf((actions[0] as { body: string }).body)).toBe('site')
    expect(failed).toBe(true)
  })

  test('A lasting failure updates its issue quietly', () => {
    const issue = opened(7, [siteDown], new Date('2026-12-22T04:17:00Z'))
    const { actions, failed } = decide([siteDown], [issue], now)
    expect(actions).toEqual([
      expect.objectContaining({ type: 'update', number: 7, kind: 'site' }),
    ])
    expect((actions[0] as { body: string }).body).toContain(
      'Last checked: 2026-12-22 05:17 UTC',
    )
    expect(of(actions, 'close')).toEqual([])
    expect(failed).toBe(false)
  })

  test('A recovered check closes its issue', () => {
    const issue = opened(9, [
      {
        ...backupPass(),
        status: 'fail',
        kind: 'database-backup',
        check: 'database-backup',
        table: dumpTable(30),
      },
    ])
    const { actions, failed } = decide([backupPass()], [issue], now)
    expect(actions).toEqual([
      {
        type: 'close',
        kind: 'database-backup',
        number: 9,
        comment: 'Recovered: the check passed at 2026-12-22 05:17 UTC.',
      },
    ])
    expect(failed).toBe(false)
  })

  test('A new event in the open errors issue fails the run', () => {
    const issue = opened(11, [
      errors(['kotivalo', 'reminders.push_run_failed', 3]),
    ])
    const { actions, failed } = decide(
      [
        errors(
          ['kotivalo', 'reminders.push_run_failed', 3],
          ['kotivalo', 'exception', 1],
        ),
      ],
      [issue],
      now,
    )
    expect(actions).toHaveLength(1)
    const [update] = actions
    expect(update).toMatchObject({ type: 'update', number: 11 })
    expect((update as { body: string }).body).toContain(
      '| kotivalo | reminders.push_run_failed | 3 |',
    )
    expect((update as { body: string }).body).toContain(
      '| kotivalo | exception | 1 |',
    )
    expect(failed).toBe(true)

    // The same pairs an hour later fail nothing, nor does a pair that left
    // the window and came back.
    const later = { number: 11, body: (update as { body: string }).body }
    expect(
      decide([errors(['kotivalo', 'exception', 2])], [later], now).failed,
    ).toBe(false)
    expect(
      decide(
        [errors(['kotivalo', 'reminders.push_run_failed', 1])],
        [later],
        now,
      ).failed,
    ).toBe(false)
  })

  test('the errors issue remembers a bounded number of pairs', () => {
    const many = (from: number) =>
      errors(
        ...Array.from({ length: 100 }, (_, i): [string, string, number] => [
          'kotivalo',
          `event_${String(from + i)}.${'x'.repeat(500)}`,
          1,
        ]),
      )
    let issue = { number: 13, body: opened(13, [many(0)]).body }
    for (let hour = 1; hour < 10; hour++) {
      const [update] = decide([many(hour * 100)], [issue], now).actions
      issue = { number: 13, body: (update as { body: string }).body }
    }
    const seen = /<!-- seen: (\[.*?\]) -->/.exec(issue.body)?.[1] ?? '[]'
    const pairs = JSON.parse(seen) as string[]
    expect(pairs).toHaveLength(SEEN_LIMIT)
    expect(pairs.every((pair) => pair.length <= CELL_LIMIT)).toBe(true)
    expect(issue.body.length).toBeLessThan(65_536)
  })

  test("A check that cannot run keeps its check's issue as it is", () => {
    const issue = opened(12, [errors(['kotivalo', 'exception', 1])])
    const { actions, failed } = decide([errorsUnknown()], [issue], now)
    expect(actions).toEqual([
      expect.objectContaining({
        type: 'open',
        kind: 'cannot-check:errors',
        title: 'Alert: the monitor cannot check the errors',
      }),
    ])
    expect(failed).toBe(true)
  })

  test('an issue is found by its marker, not its title', () => {
    const issue = { number: 3, body: opened(3, [siteDown]).body }
    const { actions } = decide(
      [siteDown],
      [issue, { number: 4, body: 'Alert: the site is down' }],
      now,
    )
    expect(actions).toEqual([
      expect.objectContaining({ type: 'update', number: 3 }),
    ])
  })

  test('a check that answers again closes its cannot-check issue', () => {
    const cannot = opened(5, [errorsUnknown()])
    const { actions, failed } = decide(
      [
        {
          check: 'errors',
          kind: 'errors',
          status: 'pass',
          table: errorsTable(),
        },
      ],
      [cannot],
      now,
    )
    expect(actions).toEqual([
      expect.objectContaining({
        type: 'close',
        number: 5,
        kind: 'cannot-check:errors',
      }),
    ])
    expect(failed).toBe(false)
  })

  test('a passing check without an issue does nothing', () => {
    expect(decide([sitePass, backupPass()], [], now)).toEqual({
      actions: [],
      failed: false,
    })
  })
})

describe('Alerting when a check cannot run', () => {
  test('A refused token is reported, not taken as healthy', () => {
    const issue = opened(12, [errors(['kotivalo', 'exception', 1])])
    const { actions } = decide([errorsUnknown('status 403')], [issue], now)
    expect(actions.filter((a) => a.kind === 'errors')).toEqual([])
    const [cannot] = actions
    expect((cannot as { body: string }).body).toContain('**status 403**')
  })
})

describe('Alert issues hold no personal data', () => {
  test("An API error's text stays out of the issue", async () => {
    const secret =
      'user 4f1c2a9e-0b7d-4c1e-9f3a-6d2b8e5a1c70 not found, alice@example.com'
    const request: CloudflareDeps = {
      fetch: () =>
        Promise.resolve(
          Response.json(
            { success: false, errors: [{ message: secret }] },
            { status: 500 },
          ),
        ),
      sleep: () => Promise.resolve(),
      now,
      accountId: 'account',
      token: 'token',
    }
    const result = await checkErrors(request)
    const { actions } = decide([result], [], now)
    const text = JSON.stringify(actions)
    expect(text).toContain('status 500')
    expect(text).not.toContain('4f1c')
    expect(text).not.toContain('not found')
    expect(text).not.toContain('@')
  })

  test('The errors issue lists only names and counts', () => {
    const { actions } = decide(
      [errors(['kotivalo', 'reminders.push_run_failed', 3])],
      [],
      now,
    )
    const body = (actions[0] as { body: string }).body
    expect(body).toContain(
      '| Worker | Event | Count |\n| --- | --- | --- |\n| kotivalo | reminders.push_run_failed | 3 |',
    )
    expect(body).toContain(
      '(https://dash.cloudflare.com/?to=/:account/workers/services/view/kotivalo/production/observability/issues)',
    )
    // One table row, and no text but the fixed sentences around it.
    expect(
      body.split('\n').filter((line) => line.startsWith('| kotivalo')),
    ).toHaveLength(1)
  })

  test('a cell that is not a name or a count is masked', () => {
    const { actions } = decide(
      [errors(['kotivalo', '@someone [link](https://x.example) <b>', 1])],
      [],
      now,
    )
    const body = (actions[0] as { body: string }).body
    expect(body).not.toContain('@someone')
    expect(body).not.toContain('<b>')
    expect(body).not.toContain('](https://x.example)')
  })
})

describe('Trying an alert by hand', () => {
  test('A simulated failure opens its issue', () => {
    const results = simulate([sitePass, backupPass(3)], 'database-backup')
    expect(results).toContainEqual(
      expect.objectContaining({
        kind: 'database-backup',
        status: 'fail',
        simulated: true,
      }),
    )
    expect(results).toContainEqual(sitePass)
    const { actions, failed } = decide(results, [], now)
    expect(actions).toEqual([
      expect.objectContaining({ type: 'open', kind: 'database-backup' }),
    ])
    expect((actions[0] as { body: string }).body).toContain(
      '**Simulated** by hand (`simulate: database-backup`)',
    )
    expect(failed).toBe(true)
  })

  test('The next run without the input closes it', () => {
    const issue = opened(20, simulate([backupPass(3)], 'database-backup'))
    const { actions } = decide([backupPass(4)], [issue], now)
    expect(actions).toEqual([
      expect.objectContaining({
        type: 'close',
        number: 20,
        kind: 'database-backup',
      }),
    ])
  })

  test('a job can be simulated while the other jobs run as usual', () => {
    const jobs: CheckResult[] = (['job:cleanup', 'job:reminders'] as const).map(
      (kind) => ({
        check: 'jobs',
        kind,
        status: 'pass',
        table: { columns: ['Job'], rows: [[kind]] },
      }),
    )
    const results = simulate(jobs, 'job:reminders')
    expect(results.map((r) => r.status)).toEqual(['pass', 'fail'])
  })

  test('a check that could not run can still be simulated', () => {
    const results = simulate([errorsUnknown()], 'errors')
    expect(results).toEqual([
      expect.objectContaining({
        kind: 'errors',
        status: 'fail',
        simulated: true,
      }),
    ])
  })
})
