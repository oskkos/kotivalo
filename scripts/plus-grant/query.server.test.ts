import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { givesPlus } from '#/features/plus-subscription/state'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { runPlusGrant } from './run.ts'

/**
 * Runs the command at the time against the local database: first to see the
 * statement it sends, then again with the database's answer to it.
 */
async function grantAt(iso: string, ...args: string[]) {
  let sql = ''
  runPlusGrant(
    args,
    new Date(iso),
    (command) => {
      sql = command.at(-1) ?? ''
      return '[{"results":[]}]'
    },
    () => undefined,
    () => undefined,
  )
  const { results } = await env.DB.prepare(sql).all()
  const output: string[] = []
  const code = runPlusGrant(
    args,
    new Date(iso),
    () => JSON.stringify([{ results }]),
    (text) => output.push(text),
    (text) => output.push(text),
  )
  return { code, output: output.join('\n') }
}

const rows = async () =>
  (
    await env.DB.prepare(
      'SELECT user_id, source, expires_at FROM plus_subscriptions',
    ).all()
  ).results

const manualUntil = (iso: string) => [
  {
    user_id: 'annika',
    source: 'manual',
    expires_at: new Date(iso).getTime(),
  },
]

beforeEach(async () => {
  await emptyTables('plus_billing', 'plus_subscriptions', 'user')
  await addTestUser('annika')
  await addTestUser('jussi')
})

describe('Granting Plus with a command', () => {
  test('A grant for 30 days by default', async () => {
    const result = await grantAt('2027-01-11T12:00:00Z', 'annika@example.com')

    expect(await rows()).toEqual(manualUntil('2027-02-10T12:00:00Z'))
    expect(result.code).toBe(0)
    expect(result.output).toContain('2027-02-10')
  })

  test('Granting again keeps when Plus was first granted', async () => {
    const grantedAt = () =>
      env.DB.prepare('SELECT granted_at FROM plus_subscriptions').first(
        'granted_at',
      )
    const first = '2027-01-11T12:00:00Z'
    await grantAt(first, 'annika@example.com')
    expect(await grantedAt()).toBe(new Date(first).getTime())

    await grantAt('2027-02-01T12:00:00Z', 'annika@example.com')

    expect(await grantedAt()).toBe(new Date(first).getTime())
  })

  test('A grant for a given number of days', async () => {
    await grantAt('2027-01-11T12:00:00Z', 'Annika@Example.com', '14')

    expect(await rows()).toEqual(manualUntil('2027-01-25T12:00:00Z'))
  })

  test('Granting again moves the end', async () => {
    await grantPlus('annika', new Date('2027-02-10T12:00:00Z'))

    await grantAt('2027-02-01T12:00:00Z', 'annika@example.com', '30')

    expect(await rows()).toEqual(manualUntil('2027-03-03T12:00:00Z'))
  })

  test('A grant without an end gets one', async () => {
    await grantPlus('annika')

    await grantAt('2027-01-11T12:00:00Z', 'annika@example.com')

    expect(await rows()).toEqual(manualUntil('2027-02-10T12:00:00Z'))
  })

  test('Paid Plus is not changed by the command', async () => {
    await env.DB.prepare(
      "INSERT INTO plus_subscriptions (user_id, source, granted_at) VALUES ('annika', 'stripe', 0)",
    ).run()

    const result = await grantAt('2027-01-11T12:00:00Z', 'annika@example.com')

    expect(await rows()).toEqual([
      { user_id: 'annika', source: 'stripe', expires_at: null },
    ])
    expect(result.code).toBe(1)
    expect(result.output).toContain('Nothing was granted')
  })

  test('A grant without an end stays for a user who pays', async () => {
    await grantPlus('annika')
    await env.DB.prepare(
      "INSERT INTO plus_billing (user_id, customer_id) VALUES ('annika', 'cus_1')",
    ).run()

    for (const status of ['active', 'trialing', 'past_due']) {
      expect(givesPlus(status)).toBe(true)
      await env.DB.prepare('UPDATE plus_billing SET status = ?')
        .bind(status)
        .run()

      const result = await grantAt('2027-01-11T12:00:00Z', 'annika@example.com')

      expect(await rows()).toEqual([
        { user_id: 'annika', source: 'manual', expires_at: null },
      ])
      expect(result.code).toBe(1)
      expect(result.output).toContain('Nothing was granted')
    }
  })

  test('A user whose subscription has ended gets a grant', async () => {
    await env.DB.prepare(
      "INSERT INTO plus_billing (user_id, customer_id, status) VALUES ('annika', 'cus_1', 'canceled')",
    ).run()

    await grantAt('2027-01-11T12:00:00Z', 'annika@example.com')

    expect(await rows()).toEqual(manualUntil('2027-02-10T12:00:00Z'))
  })

  test('An address without an account', async () => {
    const result = await grantAt('2027-01-11T12:00:00Z', 'liisa@example.com')

    expect(await rows()).toEqual([])
    expect(result.code).toBe(1)
    expect(result.output).toContain('Nothing was granted')
  })
})
