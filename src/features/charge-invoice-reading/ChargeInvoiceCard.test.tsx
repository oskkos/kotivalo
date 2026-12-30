import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { ChargeInvoiceCard } from './ChargeInvoiceCard'
import { followReading } from './pending-readings'
import { suggestChanges, type Suggestion } from './suggest'
import { flat, invoice, invoicePeriod, line, tenancyOf } from './test-data'
import type { ChargeLabels } from './labels'
import { treatmentSuggestion } from './treatment'
import type { StoredTreatment } from './stored-reading'
import type { ChargeInvoiceView } from './view.server'

// The tests' language is English, so the card is in English.
const readChargeInvoice = vi.hoisted(() => vi.fn())
const rereadChargeInvoice = vi.hoisted(() => vi.fn())
const acceptChargeInvoice = vi.hoisted(() => vi.fn())
const attachReading = vi.hoisted(() => vi.fn())
vi.mock('./functions', () => ({
  readChargeInvoice,
  rereadChargeInvoice,
  acceptChargeInvoice,
  attachReading,
}))
const setReceiptReading = vi.hoisted(() => vi.fn())
vi.mock('#/features/receipt-reading/functions', () => ({ setReceiptReading }))

// Links render as plain anchors with their target filled in; the router
// isn't under test here.
vi.mock('@tanstack/react-router', () => ({
  createLink:
    () =>
    (props: {
      children: ReactNode
      to: string
      params?: Record<string, string>
      search?: Record<string, string | undefined>
    }) => {
      const path = props.to.replace(
        /\$(\w+)/g,
        (_, name: string) => props.params?.[name] ?? '',
      )
      const query = new URLSearchParams(
        Object.entries(props.search ?? {}).flatMap(([k, v]) =>
          v === undefined ? [] : [[k, v]],
        ),
      ).toString()
      return <a href={`${path}${query ? `?${query}` : ''}`}>{props.children}</a>
    },
}))

type Shown = Exclude<Extract<ChargeInvoiceView, { ok: true }>, { card: 'none' }>

const labels: ChargeLabels = {
  financing: [{ id: 'putki', name: 'Putkiremontti' }],
  usage: [
    { id: 'vesi', kind: 'water', basis: 'per_occupant', description: null },
  ],
}

const reading = invoice([
  invoicePeriod([
    line('maintenance', 'Hoitovastike', 22800),
    line('financing', 'Pääomavastike 1', 9310),
    line('water', 'Vesimaksu', 4800, { unitPrice: 2400, quantity: 2 }),
    line('telecom', 'Tietoliikenne', 700),
  ]),
])

function suggestion(more: Partial<Suggestion> = {}): Suggestion {
  return {
    kind: 'charge_invoice',
    changes: [
      {
        type: 'amount',
        period: 0,
        line: 0,
        target: { type: 'maintenance' },
        from: '2026-07-01',
        amount: 22800,
        previous: 21400,
        correction: false,
      },
      {
        type: 'amount',
        period: 0,
        line: 1,
        target: { type: 'financing', id: 'putki' },
        from: '2026-07-01',
        amount: 9310,
        previous: 8600,
        correction: false,
      },
      {
        type: 'amount',
        period: 0,
        line: 2,
        target: { type: 'usage', id: 'vesi' },
        from: '2026-07-01',
        amount: 2400,
        previous: 2200,
        correction: false,
      },
      {
        type: 'new_usage',
        period: 0,
        line: 3,
        id: 'new:0',
        kind: 'other',
        basis: 'fixed',
        description: 'Tietoliikenne',
        from: '2026-07-01',
        amount: 700,
      },
    ],
    mentions: [],
    blocking: [],
    warnings: [],
    remembered: [],
    resolutions: [],
    key: 'k1',
    ...more,
  }
}

const read = (
  more: Partial<Extract<Shown, { card: 'read' }>> = {},
  s: Suggestion = suggestion(),
): Shown => ({
  ok: true,
  card: 'read',
  version: 'v1',
  reading,
  pages: 1,
  pagesAsked: 12,
  category: 'charges',
  canReadAgain: false,
  reviewed: false,
  suggestion: s,
  comparisons: [],
  treatment: undefined,
  labels,
  ...more,
})

function setup(
  view: Shown,
  more: { onFix?: () => void; onFixSummary?: () => void } = {},
) {
  const onChanged = vi.fn(() => Promise.resolve())
  const { unmount } = render(
    <ChargeInvoiceCard
      propertyId="flat"
      documentId="doc"
      view={view}
      onChanged={onChanged}
      onFix={more.onFix}
      onFixSummary={more.onFixSummary}
    />,
  )
  return { user: userEvent.setup(), onChanged, unmount }
}

beforeEach(() => {
  readChargeInvoice.mockReset()
  rereadChargeInvoice.mockReset()
  acceptChargeInvoice.mockReset()
  setReceiptReading.mockReset()
  attachReading.mockReset()
})

const unread: Shown = {
  ok: true,
  card: 'unread',
  readingOn: true,
  tooLarge: false,
}

describe('Charge invoice reading comes with Kotivalo Plus', () => {
  test('A free user sees the Plus line', () => {
    setup({ ok: true, card: 'plus' })

    expect(
      screen.getByText(/Kotivalo Plus summarises the housing company's papers/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe('The charge invoice card', () => {
  test('The card lists the changes', () => {
    setup(read(), { onFix: vi.fn() })

    expect(
      screen.getByText(
        'Maintenance charge: €214.00 → €228.00/month, from 01/07/2026',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Putkiremontti: €86.00 → €93.10/month, from 01/07/2026'),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Water charge: €22.00 → €24.00/occupant/month, from 01/07/2026',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'New usage charge Tietoliikenne: €7.00/month, from 01/07/2026',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Accept the changes' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Correct' })).toBeInTheDocument()
    expect(
      screen.getByText(/undone on the Charges or Usage charges page/),
    ).toBeInTheDocument()
  })

  test('The card says the charges are up to date', () => {
    setup(read({}, suggestion({ changes: [] })))

    expect(
      screen.getByText("The flat's charges are up to date with the invoice."),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Accept the changes' }),
    ).toBeNull()
  })

  test("the card doesn't say up to date when a line wasn't compared", () => {
    const uncompared: Partial<Suggestion>[] = [
      { blocking: [{ type: 'start_missing', period: 0 }] },
      {
        blocking: [{ type: 'needs_choice', period: 0, line: 1, options: [] }],
      },
      {
        mentions: [
          {
            type: 'occupants_differ',
            period: 0,
            line: 2,
            target: { type: 'usage', id: 'vesi' },
            invoice: 3,
            tenancy: 2,
          },
        ],
      },
      { mentions: [{ type: 'amount_unknown', period: 0, line: 0 }] },
      { mentions: [{ type: 'before_ownership', period: 0 }] },
      { mentions: [{ type: 'extra_maintenance_alone', period: 0, line: 0 }] },
    ]
    for (const more of uncompared) {
      const { unmount } = setup(read({}, suggestion({ changes: [], ...more })))

      expect(screen.queryByText(/up to date/)).toBeNull()
      expect(screen.getByRole('listitem')).toBeInTheDocument()
      unmount()
    }
  })

  test('an invoice read without periods or lines gives no charges', () => {
    for (const periods of [[], [invoicePeriod([])]]) {
      const { unmount } = setup(
        read({ reading: invoice(periods) }, suggestion({ changes: [] })),
      )

      expect(
        screen.getByText("The document doesn't give the flat's charges."),
      ).toBeInTheDocument()
      expect(screen.queryByText(/up to date/)).toBeNull()
      unmount()
    }
  })

  test('the card says the invoice is older than the charges', () => {
    setup(
      read(
        {},
        suggestion({
          changes: [],
          mentions: [
            {
              type: 'older_than_charges',
              period: 0,
              target: { type: 'maintenance' },
            },
          ],
        }),
      ),
    )

    expect(
      screen.getByText("The invoice is older than the flat's charges."),
    ).toBeInTheDocument()
  })

  test('A notice points to the invoice', () => {
    setup(read({}, suggestion({ kind: 'charge_notice', changes: [] })))

    expect(
      screen.getByText(/Charges aren't suggested from a charge notice/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Correct' })).toBeNull()
  })

  test('A document without charges', () => {
    setup(read({}, suggestion({ kind: 'other', changes: [] })))

    expect(
      screen.getByText("The document doesn't give the flat's charges."),
    ).toBeInTheDocument()
  })

  test('Only four pages were read', () => {
    setup(read({ pages: 4, pagesAsked: null }))

    expect(
      screen.getByText('The first four pages of the file were read.'),
    ).toBeInTheDocument()
  })

  test('Twelve pages were read', () => {
    setup(read({ pages: 12, pagesAsked: 12 }))

    expect(
      screen.getByText(
        'The first 12 pages of the file were read. Check any later pages yourself.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Read with AI again' }),
    ).toBeNull()
  })

  test('A short file says nothing about pages', () => {
    setup(read({ pages: 3, pagesAsked: 12 }))

    expect(screen.queryByText(/pages of the file were read/)).toBeNull()
  })

  test('The allowance cut a reading short', () => {
    setup(read({ pages: 3, pagesAsked: 3, canReadAgain: true }))

    expect(
      screen.getByText(/The first 3 pages of the file were read because/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Read with AI again' }),
    ).toBeInTheDocument()
  })

  test('The title is neutral', () => {
    setup(read())

    expect(
      screen.getByRole('heading', { name: 'Read by AI', level: 2 }),
    ).toBeInTheDocument()
  })

  test('Minutes with no charges and no treatment say that nothing was found', () => {
    setup(
      read({ category: 'minutes' }, suggestion({ kind: 'other', changes: [] })),
    )

    expect(
      screen.getByText(
        'No charges or financing charge treatment were found on the pages read.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.queryByText("The document doesn't give the flat's charges."),
    ).toBeNull()
  })

  test('A paper that is not a charge notice has no charges part', () => {
    setup(
      read({ category: 'notice' }, suggestion({ kind: 'other', changes: [] })),
    )

    expect(screen.queryByText('Suggested changes')).toBeNull()
    expect(
      screen.queryByText("The document doesn't give the flat's charges."),
    ).toBeNull()
  })

  test('A paper with a treatment but no charges shows only the treatment', () => {
    setup(
      read(
        {
          category: 'financial_statement',
          treatment: treatmentSuggestion(
            {
              value: 'capitalised',
              decided: 'decided',
              from: null,
              sentence: 'Rahoitusvastikkeet aktivoidaan.',
            },
            { treatments: [], ownedFrom: '2025-01-01' },
          ),
        },
        suggestion({ kind: 'other', changes: [] }),
      ),
    )

    expect(
      screen.queryByText(/No charges or financing charge treatment/),
    ).toBeNull()
    expect(
      screen.getByText('Treatment of the financing charge'),
    ).toBeInTheDocument()
  })

  test('a blocked suggestion lists why and has no accept', () => {
    setup(
      read(
        {},
        suggestion({
          blocking: [{ type: 'start_missing', period: 0 }],
        }),
      ),
      { onFix: vi.fn() },
    )

    expect(screen.getByText(/The period has no start date/)).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Accept the changes' }),
    ).toBeNull()
    expect(screen.getByRole('button', { name: 'Correct' })).toBeInTheDocument()
  })

  test('a project fee is mentioned with its amount and month', () => {
    const june = (amount: number | null) =>
      invoice([
        invoicePeriod([line('project', 'Hankeosuusmaksu', amount)], {
          start: '2026-06-01',
          end: '2026-06-30',
        }),
      ])
    const fee = suggestion({
      changes: [],
      mentions: [{ type: 'project_fee', period: 0, line: 0 }],
    })

    const { unmount } = setup(read({ reading: june(20000) }, fee))
    expect(
      screen.getByText(
        "Hankeosuusmaksu (June 2026): €200.00. A project fee isn't suggested as a charge. Record it yourself.",
      ),
    ).toBeInTheDocument()
    unmount()

    setup(read({ reading: june(null) }, fee))
    expect(
      screen.getByText(
        "Hankeosuusmaksu (June 2026): a project fee isn't suggested as a charge. Record it yourself.",
      ),
    ).toBeInTheDocument()
  })

  test("a later period's change to a new charge has its name and basis", () => {
    const lines = (water: number, telecom: number, financing: number) => [
      line('water', 'Vesimaksu', water * 2, {
        unitPrice: water,
        quantity: 2,
        basis: 'person',
      }),
      line('telecom', 'Tietoliikenne', telecom),
      line('financing', 'Pääomavastike 1', financing),
    ]
    const twoPeriods = invoice([
      invoicePeriod(lines(2200, 690, 9310), { end: '2026-12-31' }),
      invoicePeriod(lines(2400, 790, 9500), { start: '2027-01-01' }),
    ])

    setup(
      read(
        { reading: twoPeriods, labels: { financing: [], usage: [] } },
        suggestChanges(twoPeriods, flat({ tenancies: [tenancyOf(2)] }), {
          reviewed: false,
        }),
      ),
    )

    expect(
      screen.getByText(
        'Water charge: €22.00 → €24.00/occupant/month, from 01/01/2027',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Tietoliikenne: €6.90 → €7.90/month, from 01/01/2027'),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Pääomavastike 1: €93.10 → €95.00/month, from 01/01/2027',
      ),
    ).toBeInTheDocument()
  })

  test('a line whose name is unknown is named by its type', () => {
    setup(
      read(
        { reading: invoice([invoicePeriod([line('financing', '', 9310)])]) },
        suggestion({
          changes: [],
          blocking: [{ type: 'needs_choice', period: 0, line: 0, options: [] }],
        }),
      ),
    )

    expect(
      screen.getByText(/^Financing charge: choose under Correct/),
    ).toBeInTheDocument()
  })

  test('mentions and warnings are listed', () => {
    setup(
      read(
        {},
        suggestion({
          mentions: [{ type: 'project_fee', period: 0, line: 3 }],
          warnings: [
            { type: 'total_differs', period: 0, total: 37610, sum: 32000 },
          ],
        }),
      ),
    )

    expect(
      screen.getByText(
        /Tietoliikenne \(July 2026–June 2027\): €7\.00\/month\./,
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/The lines don't add up to the period's total/),
    ).toBeInTheDocument()
  })
})

describe('Reading a charge invoice from the card', () => {
  test('Reading a document added earlier', async () => {
    readChargeInvoice.mockResolvedValue({ ok: true })
    const { user, onChanged } = setup(unread)

    await user.click(screen.getByRole('button', { name: 'Read with AI' }))

    expect(readChargeInvoice).toHaveBeenCalledWith({
      data: { propertyId: 'flat', documentId: 'doc' },
    })
    await waitFor(() => {
      expect(onChanged).toHaveBeenCalled()
    })
  })

  test('Opening the details page does not start a reading', () => {
    setup(unread)

    expect(readChargeInvoice).not.toHaveBeenCalled()
  })

  test('the card says the charges are being read', async () => {
    readChargeInvoice.mockReturnValue(new Promise(() => undefined))
    const { user } = setup(unread)

    await user.click(screen.getByRole('button', { name: 'Read with AI' }))

    expect(screen.getByText('Reading the document…')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Read with AI' })).toBeNull()
  })

  test('with reading off the card shows the switch, not the button', async () => {
    setReceiptReading.mockResolvedValue({ ok: true })
    const { user, onChanged } = setup({
      ok: true,
      card: 'unread',
      readingOn: false,
      tooLarge: false,
    })

    expect(screen.queryByRole('button', { name: 'Read with AI' })).toBeNull()
    const turn = screen.getByRole('switch', {
      name: 'Read with AI',
    })
    expect(turn).not.toBeChecked()

    await user.click(turn)

    expect(setReceiptReading).toHaveBeenCalledWith({ data: { on: true } })
    await waitFor(() => {
      expect(onChanged).toHaveBeenCalled()
    })
  })
})

describe('The title of a card without a reading', () => {
  test('A paper not read yet', async () => {
    readChargeInvoice.mockReturnValue(new Promise(() => undefined))
    const { user } = setup(unread)
    expect(
      screen.getByRole('heading', { name: 'AI reading' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Read with AI' }))

    expect(screen.getByText('Reading the document…')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'AI reading' }),
    ).toBeInTheDocument()
  })

  test('A card with a reading is titled Read by AI', () => {
    setup(read())

    expect(
      screen.getByRole('heading', { name: 'Read by AI' }),
    ).toBeInTheDocument()
  })
})

describe('A reading that comes from the add form', () => {
  test('is followed and the card loaded again when it is stored', async () => {
    attachReading.mockResolvedValue({
      ok: true,
      stored: true,
      hasReading: true,
    })
    let finish: (value: { ok: true; sealed: string }) => void = () => {
      // Replaced below.
    }
    followReading({
      propertyId: 'flat',
      documentId: 'doc',
      reading: new Promise((resolve) => {
        finish = resolve
      }),
    })

    const { onChanged } = setup(unread)

    expect(screen.getByText('Reading the document…')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Read with AI' })).toBeNull()
    expect(readChargeInvoice).not.toHaveBeenCalled()
    finish({ ok: true, sealed: 'sealed text' })
    await waitFor(() => {
      expect(onChanged).toHaveBeenCalled()
    })
    expect(attachReading).toHaveBeenCalledTimes(1)
  })

  test('says so when it failed, and offers the button again', async () => {
    followReading({
      propertyId: 'flat',
      documentId: 'doc',
      reading: Promise.resolve({ ok: false, status: { name: 'failed' } }),
    })

    setup(unread)

    expect(
      await screen.findByText(/The document couldn't be read right now/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Read with AI' }),
    ).toBeInTheDocument()
  })

  test('says so when it could not be stored', async () => {
    attachReading.mockResolvedValue({
      ok: true,
      stored: false,
      hasReading: false,
    })
    followReading({
      propertyId: 'flat',
      documentId: 'doc',
      reading: Promise.resolve({ ok: true, sealed: 'sealed text' }),
    })

    setup(unread)

    expect(
      await screen.findByText(/The document couldn't be read right now/),
    ).toBeInTheDocument()
  })
})

describe("When a charge invoice can't be read", () => {
  test('A file too large to read is told when the card opens', () => {
    setup({ ...unread, tooLarge: true })

    expect(
      screen.getByText(/The file is too large to be read/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Read with AI' })).toBeNull()
    expect(readChargeInvoice).not.toHaveBeenCalled()
  })

  test('The provider fails on a charge invoice', async () => {
    readChargeInvoice.mockResolvedValue({
      ok: false,
      reason: 'reading_unavailable',
    })
    const { user } = setup(unread)

    await user.click(screen.getByRole('button', { name: 'Read with AI' }))

    expect(
      await screen.findByText(/The document couldn't be read right now/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Read with AI' }),
    ).toBeInTheDocument()
  })

  test("The day's readings are used up on a charge invoice", async () => {
    readChargeInvoice.mockResolvedValue({
      ok: false,
      reason: 'reading_limit_reached',
      availableAt: new Date(Date.now() + 3 * 3_600_000).toISOString(),
    })
    const { user } = setup(unread)

    await user.click(screen.getByRole('button', { name: 'Read with AI' }))

    expect(
      await screen.findByText(/Today's readings are used up/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Read with AI' })).toBeNull()
  })

  test('A charge invoice too large to read', async () => {
    readChargeInvoice.mockResolvedValue({
      ok: false,
      reason: 'reading_file_too_large',
    })
    const { user } = setup(unread)

    await user.click(screen.getByRole('button', { name: 'Read with AI' }))

    expect(
      await screen.findByText(
        'The file is too large to be read. Set the charges yourself on the Charges and Usage charges pages.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Read with AI' })).toBeNull()
  })
})

describe('Reading a housing company paper again', () => {
  const cut = read({ pages: 3, pagesAsked: 3, canReadAgain: true })

  test('Reading again', async () => {
    rereadChargeInvoice.mockResolvedValue({ ok: true })
    const { user, onChanged } = setup(cut)

    await user.click(screen.getByRole('button', { name: 'Read with AI again' }))

    expect(rereadChargeInvoice).toHaveBeenCalledWith({
      data: { propertyId: 'flat', documentId: 'doc' },
    })
    expect(readChargeInvoice).not.toHaveBeenCalled()
    await waitFor(() => {
      expect(onChanged).toHaveBeenCalled()
    })
  })

  test('the card says the document is being read again', async () => {
    rereadChargeInvoice.mockReturnValue(new Promise(() => undefined))
    const { user } = setup(cut)

    await user.click(screen.getByRole('button', { name: 'Read with AI again' }))

    expect(screen.getByText('Reading the document…')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Read with AI again' }),
    ).toBeNull()
  })

  test("the day's readings are used up", async () => {
    rereadChargeInvoice.mockResolvedValue({
      ok: false,
      reason: 'reading_limit_reached',
      availableAt: new Date(Date.now() + 3 * 3_600_000).toISOString(),
    })
    const { user } = setup(cut)

    await user.click(screen.getByRole('button', { name: 'Read with AI again' }))

    expect(
      await screen.findByText(/Today's readings are used up/),
    ).toBeInTheDocument()
  })

  test('a reading that changed meanwhile is shown as it is', async () => {
    rereadChargeInvoice.mockResolvedValue({
      ok: false,
      reason: 'charge_invoice_changed',
    })
    const { user, onChanged } = setup(cut)

    await user.click(screen.getByRole('button', { name: 'Read with AI again' }))

    await waitFor(() => {
      expect(onChanged).toHaveBeenCalled()
    })
  })
})

describe('Accepting from the card', () => {
  test("Accepting a new year's charges", async () => {
    acceptChargeInvoice.mockResolvedValue({ ok: true, changes: 4, missed: 0 })
    const { user, onChanged } = setup(read())

    await user.click(screen.getByRole('button', { name: 'Accept the changes' }))

    expect(acceptChargeInvoice).toHaveBeenCalledWith({
      data: { propertyId: 'flat', documentId: 'doc', key: 'k1' },
    })
    expect(
      await screen.findByText('The changes were saved.'),
    ).toBeInTheDocument()
    expect(onChanged).toHaveBeenCalled()
  })

  test('a charge that changed meanwhile is told', async () => {
    acceptChargeInvoice.mockResolvedValue({ ok: true, changes: 3, missed: 1 })
    const { user } = setup(read())

    await user.click(screen.getByRole('button', { name: 'Accept the changes' }))

    expect(
      await screen.findByText(/The charges changed meanwhile/),
    ).toBeInTheDocument()
  })

  test('A changed suggestion is refused', async () => {
    acceptChargeInvoice.mockResolvedValue({
      ok: false,
      reason: 'charge_invoice_changed',
    })
    const { user, onChanged } = setup(read())

    await user.click(screen.getByRole('button', { name: 'Accept the changes' }))

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    // The card is loaded again to show what is left.
    expect(onChanged).toHaveBeenCalled()
  })
})

describe('The financing charge treatment from a document', () => {
  const sentence = 'Yhtiökokous päätti, että rahoitusvastikkeet tuloutetaan.'
  const stated = (more: Partial<StoredTreatment> = {}): StoredTreatment => ({
    value: 'income_recognised',
    decided: 'decided',
    from: null,
    sentence,
    ...more,
  })
  const withTreatment = (
    document: StoredTreatment | null,
    treatments: {
      validFrom: string
      validTo?: string
      value: 'income_recognised' | 'capitalised'
    }[] = [],
  ) =>
    read({
      treatment: treatmentSuggestion(document, {
        treatments: treatments.map((t) => ({ validTo: null, ...t })),
        ownedFrom: '2025-01-01',
      }),
    })
  const title = 'Treatment of the financing charge'

  test("A decided treatment differs from the flat's", () => {
    setup(
      withTreatment(stated(), [
        { validFrom: '2025-01-01', value: 'capitalised' },
      ]),
    )

    expect(screen.getByRole('heading', { name: title })).toBeVisible()
    expect(screen.getByText(`“${sentence}”`)).toBeVisible()
    expect(
      screen.getByText('According to the document: Recorded as revenue'),
    ).toBeVisible()
    expect(
      screen.getByText('Flat: Placed in reserve from 01/01/2025'),
    ).toBeVisible()
    expect(
      screen.getByRole('link', { name: 'Change the treatment' }),
    ).toBeVisible()
  })

  test('A decided treatment on a flat without one', () => {
    setup(withTreatment(stated()))

    expect(screen.getByText('No treatment is set for the flat.')).toBeVisible()
    expect(
      screen.getByRole('link', { name: 'Set the treatment' }),
    ).toBeVisible()
  })

  test('a start date on a flat without a treatment names no date', () => {
    setup(withTreatment(stated({ from: '2027-01-01' })))

    expect(screen.getByText('No treatment is set for the flat.')).toBeVisible()
    expect(
      screen.getByRole('link', { name: 'Set the treatment' }),
    ).toBeVisible()
  })

  test("The flat's treatment matches the document", () => {
    setup(
      withTreatment(stated(), [
        { validFrom: '2026-01-01', value: 'income_recognised' },
      ]),
    )

    expect(
      screen.getByText("The flat's treatment matches the document."),
    ).toBeVisible()
    expect(screen.queryByRole('link', { name: /treatment/ })).toBeNull()
  })

  test('A start date matching an earlier period', () => {
    setup(
      withTreatment(stated({ from: '2026-01-01' }), [
        {
          validFrom: '2026-01-01',
          validTo: '2026-06-30',
          value: 'income_recognised',
        },
        { validFrom: '2026-07-01', value: 'capitalised' },
      ]),
    )

    expect(
      screen.getByText('Flat: Recorded as revenue from 01/01/2026'),
    ).toBeVisible()
    expect(
      screen.getByText(
        "The flat's latest treatment: Placed in reserve from 01/07/2026",
      ),
    ).toBeVisible()
    expect(
      screen.getByText("The flat's treatment matches the document."),
    ).toBeVisible()
    expect(screen.queryByRole('link', { name: /treatment/ })).toBeNull()
  })

  test('A start date before the first period', () => {
    setup(
      withTreatment(stated({ value: 'capitalised', from: '2027-01-01' }), [
        { validFrom: '2027-07-01', value: 'income_recognised' },
      ]),
    )

    expect(
      screen.getByText('No treatment applies to the flat on 01/01/2027.'),
    ).toBeVisible()
    expect(
      screen.getByText(
        "The flat's latest treatment: Recorded as revenue from 01/07/2027",
      ),
    ).toBeVisible()
    expect(
      screen.getByRole('link', { name: 'Set the treatment' }),
    ).toBeVisible()
  })

  test('A start date between two periods is not offered', () => {
    setup(
      withTreatment(stated({ value: 'capitalised', from: '2027-01-01' }), [
        {
          validFrom: '2026-01-01',
          validTo: '2027-12-31',
          value: 'income_recognised',
        },
        { validFrom: '2028-01-01', value: 'capitalised' },
      ]),
    )

    expect(
      screen.getByText('Flat: Recorded as revenue from 01/01/2026'),
    ).toBeVisible()
    expect(
      screen.getByText(
        "The flat's latest treatment: Placed in reserve from 01/01/2028",
      ),
    ).toBeVisible()
    expect(
      screen.getByText(
        "The flat's treatment on 01/01/2027 differs from the document. The treatment history can be changed only before 01/01/2026 or from 01/01/2028 onwards.",
      ),
    ).toBeVisible()
    expect(screen.queryByRole('link', { name: /treatment/ })).toBeNull()
  })

  test('A capitalised treatment is suggested', () => {
    setup(withTreatment(stated({ value: 'capitalised' })))

    expect(
      screen.getByText('According to the document: Placed in reserve'),
    ).toBeVisible()
    expect(
      screen.getByRole('link', { name: 'Set the treatment' }),
    ).toBeVisible()
  })

  test('A proposed treatment is not suggested', () => {
    setup(withTreatment(stated({ decided: 'proposed' })))

    expect(screen.getByText(`“${sentence}”`)).toBeVisible()
    expect(
      screen.getByText(/The document only proposes the treatment/),
    ).toBeVisible()
    expect(screen.queryByRole('link', { name: /treatment/ })).toBeNull()
  })

  test('A treatment not known to be decided is not suggested', () => {
    setup(withTreatment(stated({ decided: 'unknown' })))

    expect(
      screen.getByText(/The document doesn't say whether the general meeting/),
    ).toBeVisible()
    expect(screen.queryByRole('link', { name: /treatment/ })).toBeNull()
  })

  test('No part without a treatment', () => {
    setup(withTreatment(null))

    expect(screen.queryByRole('heading', { name: title })).toBeNull()
  })

  test("the link opens the treatment form with the document's values", () => {
    setup(withTreatment(stated({ value: 'capitalised', from: '2027-03-15' })))

    expect(
      screen.getByRole('link', { name: 'Set the treatment' }),
    ).toHaveAttribute(
      'href',
      '/properties/flat/amounts/treatment?treatment=capitalised&from=2027-03-01&document=doc',
    )
  })

  test('the link has no month when the document gives no date', () => {
    setup(withTreatment(stated()))

    expect(
      screen.getByRole('link', { name: 'Set the treatment' }),
    ).toHaveAttribute(
      'href',
      '/properties/flat/amounts/treatment?treatment=income_recognised&document=doc',
    )
  })
})

describe('The summary on the card', () => {
  const notice = (more: Parameters<typeof invoice>[1] = {}) =>
    read(
      {
        category: 'notice',
        reading: invoice([], { kind: 'other', category: 'notice', ...more }),
      },
      suggestion({ kind: 'other', changes: [] }),
    )

  test("The card shows a notice's summary", () => {
    setup(
      notice({
        summary: [
          { text: 'Lukitus uusitaan.', status: 'decided', page: 1 },
          { text: 'Kameravalvonta tilataan.', status: 'proposed', page: null },
        ],
        dates: [],
      }),
    )

    const items = screen.getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('Lukitus uusitaan.')
    expect(items[0]).toHaveTextContent('Decided')
    expect(items[0]).toHaveTextContent('p. 1')
    expect(items[1]).toHaveTextContent('Kameravalvonta tilataan.')
    expect(items[1]).toHaveTextContent('Proposed')
    expect(items[1]).not.toHaveTextContent('p. ')
    expect(screen.getByText('Summary')).toBeInTheDocument()
    expect(screen.queryByText('Dates')).toBeNull()
    expect(screen.getByText(/may be wrong, so check/)).toBeInTheDocument()
  })

  test('The dates are in order', () => {
    setup(
      notice({
        summary: [],
        dates: [
          {
            date: '2026-09-08',
            time: '17:00',
            what: 'Uusien kulkutunnisteiden jako',
            page: null,
          },
          {
            date: '2026-09-03',
            time: null,
            what: 'Huoneisto-ovien kuntotarkastus',
            page: 2,
          },
        ],
      }),
    )

    const items = screen.getAllByRole('listitem')
    expect(items[0]).toHaveTextContent(
      '03/09/2026: Huoneisto-ovien kuntotarkastus · p. 2',
    )
    expect(items[1]).toHaveTextContent(
      '08/09/2026 at 17:00: Uusien kulkutunnisteiden jako',
    )
    expect(screen.queryByText('Summary')).toBeNull()
  })

  test('An invoice without a summary shows none', () => {
    setup(read({}, suggestion()))
    setup(notice({ summary: [], dates: [] }))

    expect(screen.queryByText('Summary')).toBeNull()
    expect(screen.queryByText('Dates')).toBeNull()
    expect(screen.queryByText(/may be wrong/)).toBeNull()
  })

  test('the card links to the correction and says when it was corrected', async () => {
    const onFixSummary = vi.fn()
    const view = notice({
      summary: [{ text: 'Lukitus uusitaan.', status: 'decided', page: 1 }],
      dates: [],
      summaryCorrected: true,
    })
    const { user } = setup(view, { onFixSummary })

    await user.click(
      screen.getByRole('button', { name: 'Correct the summary' }),
    )

    expect(onFixSummary).toHaveBeenCalled()
    expect(screen.getByText(/The summary has been corrected/)).toBeVisible()
  })

  test('without a summary there is no link', () => {
    setup(notice({ summary: [], dates: [], summaryCorrected: true }), {
      onFixSummary: vi.fn(),
    })

    expect(
      screen.queryByRole('button', { name: 'Correct the summary' }),
    ).toBeNull()
  })

  test('A point is shown as plain text', () => {
    setup(
      notice({
        summary: [
          { text: '<b>Huom</b> pihatalkoot', status: 'info', page: null },
        ],
        dates: [],
      }),
    )

    expect(screen.getByText(/<b>Huom<\/b> pihatalkoot/)).toBeInTheDocument()
    expect(document.querySelector('b')).toBeNull()
  })
})

describe("The invoice's charges compared on wide screens", () => {
  test('The changes of a charge invoice in a table', () => {
    setup(
      read({
        comparisons: [
          {
            period: 0,
            month: '2026-07-01',
            lines: [
              {
                line: 0,
                charge: { type: 'maintenance' },
                now: 21400,
                invoice: 22800,
              },
              {
                line: 1,
                charge: { type: 'financing', id: 'putki' },
                now: 9310,
                invoice: 9310,
              },
              { line: 3, charge: null, now: null, invoice: 700 },
            ],
            total: { now: 30710, invoice: 32810 },
          },
        ],
      }),
    )
    // jsdom applies no media queries: a phone doesn't show the table.
    const table = screen.getByRole('table', { hidden: true })
    expect(table).not.toBeVisible()
    expect(
      within(table)
        .getAllByRole('row', { hidden: true })
        .map((row) => row.textContent),
    ).toEqual([
      'ChargeIn KotivaloOn the invoiceChange',
      'Maintenance charge€214.00€228.00+€14.00',
      'Putkiremontti€93.10€93.10No change',
      'Tietoliikenne–€7.00–',
      'Total€307.10€328.10+€21.00',
    ])
  })
})
