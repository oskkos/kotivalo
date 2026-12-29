import { describe, expect, test } from 'vitest'
import type { Period } from '#/features/ownership/periods'
import type { Tenancy } from '#/features/tenancies/tenancy.repository.server'
import type { TenancyPeriods } from '#/features/tenancies/month'
import { remindersDue, type DueFlat, type DueInput, type Reminder } from './due'
import type { Recipient, SentReminder } from './reminder.repository.server'
import { tenantNamed } from '#/test/tenants'

const FLAT = 'koivupolku'

type TenancyForTest = Tenancy & TenancyPeriods

function tenancy(overrides: Partial<TenancyForTest> = {}): TenancyForTest {
  return {
    id: 't1',
    propertyId: FLAT,
    tenantName: 'Mikko Lehtinen',
    tenantPhone: null,
    tenantEmail: null,
    tenants: [
      { firstName: 'Mikko', lastName: 'Lehtinen', phone: null, email: null },
    ],
    contractType: 'open_ended',
    contractMade: '2026-12-01',
    validFrom: '2027-01-01',
    termEnd: null,
    validTo: null,
    dueDay: 5,
    deposit: null,
    noticeGivenBy: null,
    noticeDate: null,
    rent: [{ validFrom: '2027-01-01', validTo: null, value: 89000 }],
    rentExceptions: [],
    occupants: [],
    fees: [],
    ...overrides,
  }
}

const pay = (month: string, amount: number, paidOn: string) => ({
  tenancyId: 't1',
  propertyId: FLAT,
  month,
  amount,
  paidOn,
})

const owner = (userId: string, archived = false): Recipient => ({
  userId,
  propertyId: FLAT,
  role: 'owner',
  recording: false,
  archived,
  locale: 'fi',
  email: `${userId}@example.com`,
})
const member = (userId: string, recording = false): Recipient => ({
  userId,
  propertyId: FLAT,
  role: 'member',
  recording,
  archived: false,
  locale: 'fi',
  email: `${userId}@example.com`,
})

function flat(
  tenancies: TenancyForTest[],
  options: {
    payments?: ReturnType<typeof pay>[]
    returned?: string[]
    ownership?: Period[]
  } = {},
): DueFlat {
  return {
    address: 'Koivupolku 7 A 4',
    data: {
      tenancies,
      payments: options.payments ?? [],
    },
    returned: new Set(options.returned ?? []),
    ownership: options.ownership ?? [],
  }
}

function due(
  today: string,
  recipients: Recipient[],
  flats: DueFlat,
  sent: SentReminder[] = [],
): DueInput {
  return { today, recipients, flats: { [FLAT]: flats }, sent }
}

/** The reminders of one user, optionally one kind. */
function remindersOf(
  input: DueInput,
  userId: string,
  kind?: Reminder['kind'],
): Reminder[] {
  const found = remindersDue(input).find((u) => u.userId === userId)
  return (found?.reminders ?? []).filter(
    (r) => kind === undefined || r.kind === kind,
  )
}

const users = (input: DueInput) =>
  remindersDue(input)
    .map((u) => u.userId)
    .sort()

const sentRentLate = (
  subject: string,
  firstSentOn: string,
  repeatedOn: string | null = null,
  userId = 'annika',
): SentReminder => ({
  userId,
  kind: 'rent_late',
  subject,
  firstSentOn,
  repeatedOn,
})

describe("Who gets a flat's reminders", () => {
  const unpaid = flat([tenancy()])

  test('Every owner of a covered flat gets its reminders', () => {
    const input = due(
      '2027-01-06',
      [owner('annika'), owner('jussi'), member('liisa')],
      unpaid,
    )

    expect(users(input)).toEqual(['annika', 'jussi'])
  })

  test('A member with recording rights gets the reminders', () => {
    const input = due(
      '2027-01-06',
      [owner('annika'), member('liisa', true)],
      unpaid,
    )

    expect(users(input)).toEqual(['annika', 'liisa'])
  })

  // "A flat Plus doesn't cover gets no reminders" and "An owner who turned
  // reminders off gets none" are decided by who the recipients are, so they
  // are tested through a run in reminders.server.test.ts.

  test('An archived flat gets no reminders for the user who archived it', () => {
    const input = due(
      '2027-01-06',
      [owner('annika', true), owner('jussi')],
      unpaid,
    )

    expect(users(input)).toEqual(['jussi'])
  })
})

describe('The rent late email reminder', () => {
  test('Rent unpaid the day after the due date', () => {
    const input = due('2027-01-06', [owner('annika')], flat([tenancy()]))

    expect(remindersOf(input, 'annika', 'rent_late')).toEqual([
      expect.objectContaining({
        subject: 't1:2027-01',
        propertyId: FLAT,
        address: 'Koivupolku 7 A 4',
        repeat: false,
        details: {
          kind: 'rent_late',
          tenancyId: 't1',
          tenants: [tenantNamed('Mikko Lehtinen')],
          month: '2027-01',
          missing: 89000,
          dueDate: '2027-01-05',
        },
      }),
    ])
  })

  test('Nothing on the due date itself', () => {
    const input = due('2027-01-05', [owner('annika')], flat([tenancy()]))

    expect(remindersOf(input, 'annika', 'rent_late')).toEqual([])
  })

  test('A partly paid month shows what is missing', () => {
    const input = due(
      '2027-01-06',
      [owner('annika')],
      flat([tenancy()], { payments: [pay('2027-01', 50000, '2027-01-04')] }),
    )

    const [reminder] = remindersOf(input, 'annika', 'rent_late')
    expect(reminder.details).toMatchObject({ missing: 39000 })
  })

  test('A paid month has no reminder', () => {
    const input = due(
      '2027-01-08',
      [owner('annika')],
      flat([tenancy()], { payments: [pay('2027-01', 89000, '2027-01-07')] }),
    )

    expect(remindersOf(input, 'annika', 'rent_late')).toEqual([])
  })

  test('An old unpaid month is not mailed', () => {
    const input = due('2027-03-10', [owner('annika')], flat([tenancy()]))

    const subjects = remindersOf(input, 'annika', 'rent_late').map(
      (r) => r.subject,
    )
    expect(subjects).not.toContain('t1:2027-01')
    expect(subjects).toContain('t1:2027-03')
  })
})

describe('The tenancy ending email reminder', () => {
  const fixedTerm = (validTo: string) =>
    flat([tenancy({ contractType: 'fixed_term', termEnd: validTo, validTo })], {
      payments: [
        pay('2027-01', 89000, '2027-01-04'),
        pay('2027-02', 89000, '2027-02-04'),
        pay('2027-03', 89000, '2027-03-04'),
      ],
    })

  test('Fourteen days before the last rent day', () => {
    const flats = fixedTerm('2027-03-31')

    expect(
      remindersOf(due('2027-03-16', [owner('annika')], flats), 'annika'),
    ).toEqual([])
    expect(
      remindersOf(due('2027-03-17', [owner('annika')], flats), 'annika'),
    ).toEqual([
      expect.objectContaining({
        kind: 'tenancy_ending',
        details: {
          kind: 'tenancy_ending',
          tenancyId: 't1',
          tenants: [tenantNamed('Mikko Lehtinen')],
          lastRentDay: '2027-03-31',
        },
      }),
    ])
  })

  test('An ending recorded inside the fourteen days', () => {
    const input = due('2027-03-26', [owner('annika')], fixedTerm('2027-03-31'))

    expect(remindersOf(input, 'annika', 'tenancy_ending')).toHaveLength(1)
  })

  test('A moved last rent day is reminded again', () => {
    const sent: SentReminder[] = [
      {
        userId: 'annika',
        kind: 'tenancy_ending',
        subject: 't1:2027-03-31',
        firstSentOn: '2027-03-17',
        repeatedOn: null,
      },
    ]
    const flats = flat(
      [
        tenancy({
          contractType: 'fixed_term',
          termEnd: '2027-04-30',
          validTo: '2027-04-30',
        }),
      ],
      {
        payments: ['2027-01', '2027-02', '2027-03', '2027-04'].map((m) =>
          pay(m, 89000, `${m}-04`),
        ),
      },
    )

    const reminders = remindersOf(
      due('2027-04-16', [owner('annika')], flats, sent),
      'annika',
      'tenancy_ending',
    )

    expect(reminders).toHaveLength(1)
    expect(reminders[0]?.details).toMatchObject({ lastRentDay: '2027-04-30' })
  })

  test('is not repeated', () => {
    const sent: SentReminder[] = [
      {
        userId: 'annika',
        kind: 'tenancy_ending',
        subject: 't1:2027-03-31',
        firstSentOn: '2027-03-17',
        repeatedOn: null,
      },
    ]

    expect(
      remindersOf(
        due('2027-03-30', [owner('annika')], fixedTerm('2027-03-31'), sent),
        'annika',
        'tenancy_ending',
      ),
    ).toEqual([])
  })
})

describe('The deposit return email reminder', () => {
  const ended = (deposit: number | null) =>
    flat([tenancy({ validTo: '2027-03-31', deposit })], {
      payments: ['2027-01', '2027-02', '2027-03'].map((m) =>
        pay(m, 89000, `${m}-04`),
      ),
    })

  test('A deposit not returned after the tenancy ended', () => {
    const input = due('2027-04-01', [owner('annika')], ended(178000))

    expect(remindersOf(input, 'annika', 'deposit_return')).toEqual([
      expect.objectContaining({
        subject: 't1',
        details: {
          kind: 'deposit_return',
          tenancyId: 't1',
          tenants: [tenantNamed('Mikko Lehtinen')],
          deposit: 178000,
          deadline: '2027-04-14',
        },
      }),
    ])
  })

  test('Nothing on the last rent day itself', () => {
    const input = due('2027-03-31', [owner('annika')], ended(178000))

    expect(remindersOf(input, 'annika', 'deposit_return')).toEqual([])
  })

  test('A recorded return has no reminder', () => {
    const flats = flat([tenancy({ validTo: '2027-03-31', deposit: 178000 })], {
      returned: ['t1'],
    })

    expect(
      remindersOf(
        due('2027-04-02', [owner('annika')], flats),
        'annika',
        'deposit_return',
      ),
    ).toEqual([])
  })

  test('A tenancy without a deposit has no reminder', () => {
    const input = due('2027-04-01', [owner('annika')], ended(null))

    expect(remindersOf(input, 'annika', 'deposit_return')).toEqual([])
  })
})

describe('The tax season email reminder', () => {
  const together: Period = {
    validFrom: '2020-01-01',
    validTo: null,
    reason: null,
    shares: [{ userId: 'annika', share: 10000 }],
  }
  const withJussi: Period[] = [
    {
      validFrom: '2026-07-01',
      validTo: null,
      reason: null,
      shares: [
        { userId: 'annika', share: 10000 },
        { userId: 'jussi', share: 0 },
      ],
    },
    {
      validFrom: '2020-01-01',
      validTo: '2026-06-30',
      reason: null,
      shares: [
        { userId: 'annika', share: 5000 },
        { userId: 'jussi', share: 5000 },
      ],
    },
  ]

  test('Form 7H figures on 1 April', () => {
    const flats = flat([], { ownership: [together] })

    expect(
      remindersOf(due('2027-03-31', [owner('annika')], flats), 'annika'),
    ).toEqual([])
    expect(
      remindersOf(due('2027-04-01', [owner('annika')], flats), 'annika'),
    ).toEqual([
      expect.objectContaining({
        kind: 'tax_season',
        subject: `${FLAT}:2026`,
        details: { kind: 'tax_season', year: 2026 },
      }),
    ])
  })

  test('A share that ended during the year', () => {
    const input = due(
      '2027-04-01',
      [owner('annika'), member('jussi')],
      flat([], { ownership: withJussi }),
    )

    expect(remindersOf(input, 'jussi', 'tax_season')).toHaveLength(1)
  })

  test('A member who never had a share gets none', () => {
    const input = due(
      '2027-04-01',
      [owner('annika'), member('liisa')],
      flat([], { ownership: [together] }),
    )

    expect(users(input)).toEqual(['annika'])
  })

  test('Plus from mid-April', () => {
    const flats = flat([], { ownership: [together] })

    expect(
      remindersOf(due('2027-04-12', [owner('annika')], flats), 'annika'),
    ).toHaveLength(1)
    expect(
      remindersOf(due('2027-05-02', [owner('annika')], flats), 'annika'),
    ).toEqual([])
  })
})

describe('Each reminder is sent once and repeated once', () => {
  const unpaid = flat([tenancy()])

  test('A second run on the same day sends nothing new', () => {
    const input = due('2027-01-06', [owner('annika')], unpaid, [
      sentRentLate('t1:2027-01', '2027-01-06'),
    ])

    expect(remindersDue(input)).toEqual([])
  })

  test('Still unpaid a week later', () => {
    const sent = (repeatedOn: string | null) => [
      sentRentLate('t1:2027-01', '2027-01-06', repeatedOn),
    ]
    const on = (today: string, repeatedOn: string | null = null) =>
      remindersOf(
        due(today, [owner('annika')], unpaid, sent(repeatedOn)),
        'annika',
      ).filter((r) => r.subject === 't1:2027-01')

    for (const day of ['07', '08', '09', '10', '11', '12']) {
      expect(on(`2027-01-${day}`)).toEqual([])
    }
    expect(on('2027-01-13')).toEqual([
      expect.objectContaining({ subject: 't1:2027-01', repeat: true }),
    ])
    // Once repeated, never again.
    expect(on('2027-01-14', '2027-01-13')).toEqual([])
    expect(on('2027-02-20', '2027-01-13')).toEqual([])
  })

  test('Paid before the repeat', () => {
    const paid = flat([tenancy()], {
      payments: [pay('2027-01', 89000, '2027-01-10')],
    })
    const input = due('2027-01-13', [owner('annika')], paid, [
      sentRentLate('t1:2027-01', '2027-01-06'),
    ])

    expect(remindersDue(input)).toEqual([])
  })

  test('Turning reminders on later sends what is still in its window', () => {
    const input = due('2027-01-11', [owner('annika')], unpaid)

    expect(remindersOf(input, 'annika', 'rent_late')).toHaveLength(1)
  })

  test('A reminder sent to one owner is still sent to the other', () => {
    const input = due('2027-01-06', [owner('annika'), owner('jussi')], unpaid, [
      sentRentLate('t1:2027-01', '2027-01-06'),
    ])

    expect(users(input)).toEqual(['jussi'])
  })

  test('A deleted record does not send the reminder again', () => {
    // The record is kept 60 days; the window is over by then.
    const input = due('2027-03-07', [owner('annika')], unpaid)

    expect(
      remindersOf(input, 'annika', 'rent_late').map((r) => r.subject),
    ).not.toContain('t1:2027-01')
  })

  test('A user’s reminders come oldest first', () => {
    const late = flat([
      tenancy({
        rent: [{ validFrom: '2026-12-01', validTo: null, value: 89000 }],
        validFrom: '2026-12-01',
        validTo: '2027-01-10',
      }),
    ])

    const [user] = remindersDue(due('2027-01-04', [owner('annika')], late))

    expect(user.reminders.map((r) => r.subject)).toEqual([
      't1:2026-12',
      't1:2027-01-10',
    ])
    expect(user.reminders.map((r) => r.arose)).toEqual([
      '2026-12-06',
      '2026-12-27',
    ])
  })
})
