import { describe, expect, test } from 'vitest'
import type { UsageChargePeriods } from './months'
import { undoRemovalText } from './undo-text'

// The unit tests run in Finnish.

const sauna = (months: string[]): UsageChargePeriods => ({
  id: 'sauna',
  kind: 'sauna',
  basis: 'fixed',
  description: null,
  periods: [{ validFrom: '2026-01-01', validTo: null, value: 1200 }],
  exceptions: months.map((month) => ({
    id: month,
    month,
    amount: 0,
    note: null,
  })),
})

describe('Undoing the latest usage charge change', () => {
  test('Undoing the only amount removes the one-off months', () => {
    expect(undoRemovalText(sauna(['2026-03']))).toContain(
      'ja sen mukana 1 poikkeavan kuukauden',
    )
    expect(undoRemovalText(sauna(['2026-03', '2026-04']))).toContain(
      'ja sen mukana 2 poikkeavaa kuukautta',
    )
  })

  test('a usage charge without one-off months has the plain text', () => {
    expect(undoRemovalText(sauna([]))).not.toContain('poikkeav')
  })
})
