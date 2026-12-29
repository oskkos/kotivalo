// The Workers Free plan gives a cron run 10 ms of CPU (design.md, risks).
// This runs the decision in workerd over 100 covered flats and writes the
// time down, so a slow change shows in the test output; the bound is loose
// because a test runner is slower than a Worker's own isolate.
import { describe, expect, test } from 'vitest'
import { remindersDue, type DueFlat, type Recipient } from './due'
import { tenantNamed } from '#/test/tenants'

function flat(n: number): DueFlat {
  const id = `t${String(n)}`
  return {
    address: `Koivupolku ${String(n)}`,
    data: {
      tenancies: [
        {
          id,
          validFrom: '2026-06-01',
          validTo: null,
          dueDay: 5,
          tenants: [tenantNamed('Mikko Lehtinen')],
          deposit: 178000,
          rent: [{ validFrom: '2026-06-01', validTo: null, value: 89000 }],
          rentExceptions: [],
          occupants: [],
          fees: [],
        },
      ],
      // The first months are paid, the last two are not.
      payments: ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10'].map(
        (month) => ({
          tenancyId: id,
          month,
          amount: 89000,
          paidOn: `${month}-04`,
        }),
      ),
    },
    returned: new Set(),
    ownership: [],
  }
}

describe('The cost of the reminders’ decision', () => {
  test('100 covered flats are decided quickly', () => {
    const flats = Object.fromEntries(
      Array.from({ length: 100 }, (_, n) => [`p${String(n)}`, flat(n)]),
    )
    const recipients: Recipient[] = Object.keys(flats).map((propertyId, n) => ({
      userId: `u${String(n % 50)}`,
      propertyId,
      role: 'owner',
      recording: false,
      archived: false,
      locale: 'fi',
      email: `u${String(n % 50)}@example.com`,
    }))

    const started = performance.now()
    const due = remindersDue({
      today: '2026-12-06',
      recipients,
      flats,
      sent: [],
    })
    const took = performance.now() - started

    console.info(`remindersDue: 100 flats in ${took.toFixed(1)} ms`)
    expect(due).toHaveLength(50)
    expect(took).toBeLessThan(500)
  })
})
