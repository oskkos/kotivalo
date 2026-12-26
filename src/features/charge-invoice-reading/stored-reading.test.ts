import { describe, expect, test } from 'vitest'
import { chargeInvoiceAnswer, type ChargeInvoiceAnswer } from './instructions'
import { orderDates } from './summary'
import {
  NOTHING_FOUND,
  parseStoredReading,
  stringifyStoredReading,
  toStoredReading as toStored,
} from './stored-reading'

/** The tests' provider counted 12 pages. */
const toStoredReading = (answer: ChargeInvoiceAnswer, pages = 12) =>
  toStored(answer, pages)

type Line = ChargeInvoiceAnswer['periods'][number]['lines'][number]

function line(
  type: Line['type'],
  name: string,
  monthlyAmount: number | null,
  more: Partial<Line> = {},
): Line {
  return {
    type,
    name,
    premises: 'any',
    unit_price: null,
    basis: null,
    quantity: null,
    monthly_amount: monthlyAmount,
    ...more,
  }
}

function answer(
  lines: Line[],
  period: Partial<ChargeInvoiceAnswer['periods'][number]> = {},
  more: Partial<ChargeInvoiceAnswer> = {},
): ChargeInvoiceAnswer {
  return {
    kind: 'charge_invoice',
    category: 'charges',
    company: 'As Oy Koivupolku 7',
    unit: 'A 4',
    periods: [
      {
        start: '2026-07-01',
        end: '2027-06-30',
        monthly_total: 376.1,
        lines,
        ...period,
      },
    ],
    financing_treatment: {
      treatment: 'not_stated',
      decided: null,
      from: null,
      quote: null,
    },
    name: null,
    date: null,
    about_date: null,
    summary: [],
    dates: [],
    ...more,
  }
}

describe('What a charge invoice reading holds', () => {
  test("The reading's category is stored", () => {
    expect(
      toStoredReading(
        answer([], {}, { kind: 'other', category: 'financial_statement' }),
      ).category,
    ).toBe('financial_statement')
    expect(toStoredReading(answer([])).category).toBe('charges')
  })

  test("A category the reading doesn't know is none", () => {
    const parsed = chargeInvoiceAnswer.parse({
      ...answer([line('maintenance', 'Hoitovastike', 228)]),
      category: 'budget',
    })

    const stored = toStoredReading(parsed)

    expect(stored.category).toBeNull()
    expect(stored.periods[0].lines).toHaveLength(1)
  })

  test('A sentence about the loan share payments gives no treatment', () => {
    for (const quote of [
      'Yhtiökokouksessa 29.5.2024 päätetty osakkaiden lainaosuuksien rahastoinnista lainanlyhennysrahastoon.',
      'Hallitus saa periä tai jättää perimättä tarvittaessa 1-2 hoitovastiketta.',
    ]) {
      expect(
        toStoredReading(withTreatment({ treatment: 'fund', quote })).treatment,
      ).toBeNull()
    }
  })

  test('The sentence names the financing charge in any inflection and language', () => {
    for (const quote of [
      'Rahoitusvastikkeet tuloutetaan.',
      'Pääomavastikkeiden tuloutuksesta päätettiin.',
      'PÄÄOMAVASTIKE rahastoidaan.',
      'Finansieringsvederlaget redovisas som intäkt.',
      'Kapitalvederlagen fonderas.',
    ]) {
      expect(toStoredReading(withTreatment({ quote })).treatment).not.toBeNull()
    }
  })

  test("An invoice's reading is stored in cents", () => {
    const stored = toStoredReading(
      answer([
        line('maintenance', 'Hoitovastike', 228),
        line('financing', 'Pääomavastike 1', 93.1),
        line('water', 'Vesimaksu', 48, {
          unit_price: 24,
          quantity: 2,
          basis: 'person',
        }),
        line('telecom', 'Tietoliikenne', 7),
      ]),
    )

    expect(stored).toEqual({
      version: 1,
      kind: 'charge_invoice',
      category: 'charges',
      company: 'As Oy Koivupolku 7',
      unit: 'A 4',
      periods: [
        {
          start: '2026-07-01',
          end: '2027-06-30',
          total: 37610,
          lines: [
            {
              type: 'maintenance',
              name: 'Hoitovastike',
              amount: 22800,
              unitPrice: null,
              quantity: null,
              basis: null,
            },
            {
              type: 'financing',
              name: 'Pääomavastike 1',
              amount: 9310,
              unitPrice: null,
              quantity: null,
              basis: null,
            },
            {
              type: 'water',
              name: 'Vesimaksu',
              amount: 4800,
              unitPrice: 2400,
              quantity: 2,
              basis: 'person',
            },
            {
              type: 'telecom',
              name: 'Tietoliikenne',
              amount: 700,
              unitPrice: null,
              quantity: null,
              basis: null,
            },
          ],
        },
      ],
      treatment: null,
      summary: [],
      dates: [],
    })
  })

  test('An amount with fractions of a cent is unknown', () => {
    const stored = toStoredReading(
      answer([line('financing', 'Pääomavastike', 93.105)]),
    )

    expect(stored.periods[0].lines[0].amount).toBeNull()
  })

  test('A zero line is left out', () => {
    const stored = toStoredReading(
      answer([
        line('maintenance', 'Hoitovastike', 228),
        line('sauna', 'Saunamaksu', 0),
      ]),
    )

    expect(stored.periods[0].lines.map((l) => l.type)).toEqual(['maintenance'])
  })

  test('a notice line with a unit price of zero and no amount is left out', () => {
    const stored = toStoredReading(
      answer([line('sauna', 'Sauna', null, { unit_price: 0 })]),
    )

    expect(stored.periods[0].lines).toEqual([])
  })

  test('an amount below 0 or above 99 999,99 € is unknown', () => {
    const stored = toStoredReading(
      answer([
        line('maintenance', 'Hoitovastike', -5),
        line('financing', 'Pääomavastike', 100_000),
        line('water', 'Vesimaksu', 99_999.99),
      ]),
    )

    expect(stored.periods[0].lines.map((l) => l.amount)).toEqual([
      null,
      null,
      9_999_999,
    ])
  })

  test('a date that is not a valid date is unknown', () => {
    const stored = toStoredReading(
      answer([], { start: '2026-02-30', end: '31.12.2026' }),
    )

    expect(stored.periods[0]).toMatchObject({ start: null, end: null })
  })

  test('a name or a unit over 100 characters is unknown', () => {
    const long = 'x'.repeat(101)
    const stored = toStoredReading(
      answer([line('other', long, 5)], {}, { company: long, unit: long }),
    )

    expect(stored.company).toBeNull()
    expect(stored.unit).toBeNull()
    expect(stored.periods[0].lines[0].name).toBe('')
  })

  test('names are trimmed and an empty one is unknown', () => {
    const stored = toStoredReading(
      answer([], {}, { company: '  As Oy Koivupolku  ', unit: '   ' }),
    )

    expect(stored.company).toBe('As Oy Koivupolku')
    expect(stored.unit).toBeNull()
  })

  test('a quantity that is not positive is unknown', () => {
    const stored = toStoredReading(
      answer([
        line('water', 'Vesimaksu', 24, { quantity: 0 }),
        line('water', 'Vesimaksu', 24, { quantity: 2.5 }),
      ]),
    )

    expect(stored.periods[0].lines.map((l) => l.quantity)).toEqual([null, 2.5])
  })

  test('a document of another kind has no periods to keep', () => {
    expect(
      toStoredReading(answer([], {}, { kind: 'other', periods: [] })),
    ).toMatchObject({ kind: 'other', periods: [] })
  })

  test("A notice's treatment is stored with its sentence", () => {
    expect(toStoredReading(withTreatment({})).treatment).toEqual({
      value: 'income_recognised',
      decided: 'decided',
      from: null,
      sentence: SENTENCE,
    })
    expect(
      toStoredReading(
        withTreatment({
          treatment: 'fund',
          decided: false,
          from: '2027-01-01',
        }),
      ).treatment,
    ).toEqual({
      value: 'capitalised',
      decided: 'proposed',
      from: '2027-01-01',
      sentence: SENTENCE,
    })
    expect(
      toStoredReading(withTreatment({ decided: null })).treatment?.decided,
    ).toBe('unknown')
  })

  test('A treatment not stated is none', () => {
    expect(
      toStoredReading(withTreatment({ treatment: 'not_stated', quote: null }))
        .treatment,
    ).toBeNull()
  })

  test('A treatment without its sentence is not stated', () => {
    expect(toStoredReading(withTreatment({ quote: null })).treatment).toBeNull()
    expect(toStoredReading(withTreatment({ quote: '  ' })).treatment).toBeNull()
  })

  test('a sentence over 500 characters is not stated', () => {
    const long = (length: number) =>
      `Rahoitusvastikkeet ${'x'.repeat(length - 'Rahoitusvastikkeet '.length)}`
    expect(
      toStoredReading(withTreatment({ quote: long(501) })).treatment,
    ).toBeNull()
    expect(
      toStoredReading(withTreatment({ quote: ` ${long(500)} ` })).treatment
        ?.sentence,
    ).toHaveLength(500)
  })

  test("A treatment's start date is checked", () => {
    expect(
      toStoredReading(withTreatment({ from: '2027-01-01' })).treatment?.from,
    ).toBe('2027-01-01')
    expect(
      toStoredReading(withTreatment({ from: '2027-02-30' })).treatment?.from,
    ).toBeNull()
    expect(
      toStoredReading(withTreatment({ from: 'vuonna 2027' })).treatment,
    ).toMatchObject({ from: null, value: 'income_recognised' })
  })
})

const SENTENCE = 'Yhtiökokous päätti, että rahoitusvastikkeet tuloutetaan.'

function withTreatment(
  more: Partial<ChargeInvoiceAnswer['financing_treatment']>,
) {
  return answer(
    [],
    {},
    {
      kind: 'charge_notice',
      financing_treatment: {
        treatment: 'income',
        decided: true,
        from: null,
        quote: SENTENCE,
        ...more,
      },
    },
  )
}

describe('the stored JSON', () => {
  test('is parsed back as it was written', () => {
    const stored = toStoredReading(
      answer([line('maintenance', 'Hoitovastike', 228)]),
    )

    expect(parseStoredReading(stringifyStoredReading(stored))).toEqual(stored)
  })

  test('a reading stored without the basis has it unknown', () => {
    const stored = toStoredReading(
      answer([line('water', 'Vesimaksu', 48, { basis: 'person' })]),
    )
    expect(stored.periods[0].lines[0].basis).toBe('person')

    const old = stringifyStoredReading(stored).replace(',"basis":"person"', '')

    expect(old).not.toContain('basis')
    expect(parseStoredReading(old)?.periods[0].lines[0].basis).toBeNull()
  })

  test('a reading stored before the category has none', () => {
    const stored = toStoredReading(
      answer([line('financing', 'Pääomavastike', 93.1)]),
    )
    const old = JSON.parse(stringifyStoredReading(stored)) as Record<
      string,
      unknown
    >
    delete old.category

    const parsed = parseStoredReading(JSON.stringify(old))

    expect(parsed?.category).toBeNull()
    expect(parsed?.periods).toEqual(stored.periods)
  })

  test('a reading stored before the treatment has none', () => {
    const stored = toStoredReading(
      answer([line('financing', 'Pääomavastike', 93.1)]),
    )
    const old = JSON.parse(stringifyStoredReading(stored)) as Record<
      string,
      unknown
    >
    delete old.treatment

    expect(parseStoredReading(JSON.stringify(old))?.treatment).toBeNull()
  })

  test('a treatment is parsed back as it was written', () => {
    const stored = toStoredReading(withTreatment({ from: '2027-01-01' }))

    expect(parseStoredReading(stringifyStoredReading(stored))).toEqual(stored)
  })

  test('a reading with a key it does not know still parses (the rollback)', () => {
    // Change 1's schema had no `treatment`; the reverse is a newer reading
    // parsed by older code, which Zod strips. Here: today's code ignores a
    // key a later change adds.
    const stored = toStoredReading(withTreatment({}))
    const later = { ...stored, somethingLater: { a: 1 } }

    expect(parseStoredReading(JSON.stringify(later))).toEqual(stored)
  })

  test('keeps a correction on a line', () => {
    const stored = toStoredReading(
      answer([line('financing', 'Pääomavastike', 93.1)]),
    )
    stored.periods[0].lines[0].target = 'new'

    expect(
      parseStoredReading(stringifyStoredReading(stored))?.periods[0].lines[0]
        .target,
    ).toBe('new')
  })

  test('is undefined when it is not JSON or not the shape', () => {
    expect(parseStoredReading('not json')).toBeUndefined()
    expect(parseStoredReading('{"version":2}')).toBeUndefined()
    expect(parseStoredReading(JSON.stringify(NOTHING_FOUND))).toEqual(
      NOTHING_FOUND,
    )
  })
})

type Point = NonNullable<ChargeInvoiceAnswer['summary']>[number]
type DateItem = NonNullable<ChargeInvoiceAnswer['dates']>[number]

const point = (text: string, more: Partial<Point> = {}): Point => ({
  text,
  status: 'decided',
  page: 1,
  ...more,
})

const dated = (date: string, more: Partial<DateItem> = {}): DateItem => ({
  date,
  time: null,
  what: 'Tarkastus',
  page: 1,
  ...more,
})

describe("A housing company paper's summary", () => {
  test("A notice's summary is stored", () => {
    const stored = toStoredReading(
      answer(
        [],
        {},
        {
          kind: 'charge_notice',
          summary: [
            point(
              'Lukitus uusitaan Abloy Easy -avaimilla; urakan kustannus on enintään 27 000 euroa.',
            ),
            point(
              'Hallitukselle myönnettiin valtuudet tilata kameravalvonta piha-alueille.',
            ),
          ],
        },
      ),
    )

    expect(stored.summary).toEqual([
      {
        text: 'Lukitus uusitaan Abloy Easy -avaimilla; urakan kustannus on enintään 27 000 euroa.',
        status: 'decided',
        page: 1,
      },
      {
        text: 'Hallitukselle myönnettiin valtuudet tilata kameravalvonta piha-alueille.',
        status: 'decided',
        page: 1,
      },
    ])
    expect(stored.dates).toEqual([])
  })

  test('The dates are stored with their times', () => {
    const stored = toStoredReading(
      answer(
        [],
        {},
        {
          dates: [
            dated('2026-09-08', {
              time: '17:00',
              what: 'Uusien kulkutunnisteiden jako kerhotilassa',
            }),
          ],
        },
      ),
    )

    expect(stored.dates).toEqual([
      {
        date: '2026-09-08',
        time: '17:00',
        what: 'Uusien kulkutunnisteiden jako kerhotilassa',
        page: 1,
      },
    ])
  })

  test('A point too long is left out', () => {
    const stored = toStoredReading(
      answer(
        [],
        {},
        {
          summary: [point('a'.repeat(301)), point('b'.repeat(40))],
        },
      ),
    )

    expect(stored.summary?.map((item) => item.text)).toEqual(['b'.repeat(40)])
  })

  test('A point of exactly 300 characters, empty or with another status is checked', () => {
    const stored = toStoredReading(
      answer(
        [],
        {},
        {
          summary: [
            point(` ${'a'.repeat(300)} `),
            point('  '),
            point('Muu', { status: 'urgent' }),
          ],
        },
      ),
    )

    expect(stored.summary).toEqual([
      { text: 'a'.repeat(300), status: 'decided', page: 1 },
    ])
  })

  test('A ninth point is left out', () => {
    const nine = Array.from({ length: 9 }, (_, index) =>
      point(`Kohta ${String(index + 1)}`),
    )

    const stored = toStoredReading(answer([], {}, { summary: nine }))

    expect(stored.summary?.map((item) => item.text)).toEqual(
      nine.slice(0, 8).map((item) => item.text),
    )
  })

  test('An eleventh date is left out', () => {
    const eleven = Array.from({ length: 11 }, (_, index) =>
      dated(`2026-10-${String(index + 1).padStart(2, '0')}`),
    )

    const stored = toStoredReading(answer([], {}, { dates: eleven }))

    expect(stored.dates).toHaveLength(10)
    expect(stored.dates?.[9].date).toBe('2026-10-10')
  })

  test("A date that isn't a day is left out", () => {
    const stored = toStoredReading(
      answer(
        [],
        {},
        {
          dates: [
            dated('2026-09-31'),
            dated('2026-09-03', { time: '25:00' }),
            dated('2026-09-04', { what: '  ' }),
            dated('2026-09-05', { what: 'x'.repeat(201) }),
            dated('syyskuu'),
          ],
        },
      ),
    )

    expect(stored.dates).toEqual([
      { date: '2026-09-03', time: null, what: 'Tarkastus', page: 1 },
    ])
  })

  test('A page beyond the pages read is no page', () => {
    const stored = toStoredReading(
      answer(
        [],
        {},
        {
          summary: [
            point('Kolmastoista', { page: 13 }),
            point('Viimeinen', { page: 12 }),
            point('Nollas', { page: 0 }),
          ],
          dates: [dated('2026-09-03', { page: 14 })],
        },
      ),
      12,
    )

    expect(stored.summary?.map((item) => item.page)).toEqual([null, 12, null])
    expect(stored.dates?.[0].page).toBeNull()
  })

  test('A summary of the wrong shape spoils nothing else', () => {
    const parsed = chargeInvoiceAnswer.parse({
      ...answer([line('maintenance', 'Hoitovastike', 228)]),
      summary: 'Hoitovastike nousee',
      dates: [{ date: 5 }],
    })

    const stored = toStoredReading(parsed)

    expect(stored.periods[0].lines).toHaveLength(1)
    expect(stored.summary).toEqual([])
    expect(stored.dates).toEqual([])
  })

  test('A reading from before the summary has none', () => {
    const stored = toStoredReading(answer([]))
    const old = JSON.parse(stringifyStoredReading(stored)) as Record<
      string,
      unknown
    >
    delete old.summary
    delete old.dates

    const parsed = parseStoredReading(JSON.stringify(old))

    expect(parsed?.summary).toBeNull()
    expect(parsed?.dates).toBeNull()
  })

  test('is parsed back as it was written', () => {
    const stored = toStoredReading(
      answer(
        [],
        {},
        {
          summary: [point('Kohta', { status: 'proposed', page: 3 })],
          dates: [dated('2026-09-03', { time: '08:00' })],
        },
      ),
    )

    expect(parseStoredReading(stringifyStoredReading(stored))).toEqual(stored)
  })
})

describe('orderDates', () => {
  test('puts the days in order, a day without a time first, then by time', () => {
    const at = (date: string, time: string | null, what: string) => ({
      date,
      time,
      what,
      page: null,
    })

    const ordered = orderDates([
      at('2026-09-08', '17:00', 'c'),
      at('2026-09-03', '09:00', 'b'),
      at('2026-09-03', null, 'a'),
      at('2026-09-08', '08:30', 'd'),
    ])

    expect(ordered.map((item) => item.what)).toEqual(['a', 'b', 'd', 'c'])
  })

  test('keeps the reading order of the same moment', () => {
    const at = (what: string) => ({
      date: '2026-09-03',
      time: null,
      what,
      page: null,
    })

    expect(orderDates([at('x'), at('y')]).map((item) => item.what)).toEqual([
      'x',
      'y',
    ])
  })
})
