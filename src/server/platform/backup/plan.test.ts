import { describe, expect, test } from 'vitest'
import { dumpKey, expiredDumps, planFiles } from './plan'

const now = new Date('2026-11-30T01:00:00Z')
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000)

describe('dumpKey', () => {
  test('names the dump by the UTC day', () => {
    expect(dumpKey(new Date('2026-11-30T23:59:00Z'))).toBe('d1/2026-11-30.sql')
  })
})

describe('expiredDumps', () => {
  test('keeps dumps younger than 30 days', () => {
    const dumps = [
      { key: 'd1/new.sql', uploaded: daysAgo(29) },
      { key: 'd1/old.sql', uploaded: daysAgo(30) },
      { key: 'd1/older.sql', uploaded: daysAgo(45) },
    ]
    expect(expiredDumps(dumps, now)).toEqual(['d1/old.sql', 'd1/older.sql'])
  })
})

describe('planFiles', () => {
  const base = { now, budget: 100, markers: [] }

  test('copies files that have no copy yet', () => {
    const plan = planFiles({
      ...base,
      source: ['receipts/b', 'receipts/a', 'attachments/c'],
      copied: ['receipts/a'],
    })
    expect(plan.copy).toEqual(['attachments/c', 'receipts/b'])
    expect(plan).toMatchObject({ mark: [], unmark: [], purge: [], pending: 0 })
  })

  test('marks copies whose file left the app', () => {
    const plan = planFiles({
      ...base,
      source: [],
      copied: ['receipts/a', 'receipts/b'],
      markers: [{ key: 'receipts/b', uploaded: daysAgo(3) }],
    })
    expect(plan.mark).toEqual(['receipts/a'])
    expect(plan.purge).toEqual([])
  })

  test('purges a deleted file 30 days after it was marked', () => {
    const plan = planFiles({
      ...base,
      source: [],
      copied: ['receipts/a', 'receipts/b'],
      markers: [
        { key: 'receipts/a', uploaded: daysAgo(30) },
        { key: 'receipts/b', uploaded: daysAgo(29) },
      ],
    })
    expect(plan.purge).toEqual(['receipts/a'])
    expect(plan.mark).toEqual([])
  })

  test('removes the marker of a file that is back', () => {
    const plan = planFiles({
      ...base,
      source: ['receipts/a'],
      copied: ['receipts/a'],
      markers: [{ key: 'receipts/a', uploaded: daysAgo(40) }],
    })
    expect(plan).toMatchObject({ unmark: ['receipts/a'], purge: [], copy: [] })
  })

  test('stays within the budget and leaves the rest pending', () => {
    const plan = planFiles({
      now,
      budget: 5,
      source: ['n1', 'n2', 'n3'],
      copied: ['gone1', 'gone2'],
      markers: [{ key: 'old', uploaded: daysAgo(31) }],
    })
    // purge 1 + mark 2 = 3 operations, then one copy of two operations.
    expect(plan.purge).toEqual(['old'])
    expect(plan.mark).toEqual(['gone1', 'gone2'])
    expect(plan.copy).toEqual(['n1'])
    expect(plan.pending).toBe(2)
  })
})
