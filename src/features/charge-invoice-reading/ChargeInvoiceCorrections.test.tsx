import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { ChargeInvoiceCorrections } from './ChargeInvoiceCorrections'
import type { ChargeLabels } from './labels'
import { invoice, invoicePeriod, line } from './test-data'

// jsdom's browser language is English, so the page is in English.
const saveChargeInvoiceCorrections = vi.hoisted(() => vi.fn())
vi.mock('./functions', () => ({ saveChargeInvoiceCorrections }))

const labels: ChargeLabels = {
  financing: [
    { id: 'julkisivu', name: 'Julkisivu' },
    { id: 'hissi', name: 'Hissi' },
  ],
  usage: [],
}

function setup(
  reading = invoice([
    invoicePeriod(
      [
        line('maintenance', 'Hoitovastike', 22800),
        line('financing', 'Pääomavastike 4', 4500),
        line('financing', 'Pääomavastike 5', 2600),
        line('project', 'Projektimaksu', 1000),
      ],
      { total: 30900 },
    ),
  ]),
  resolutions: Parameters<typeof ChargeInvoiceCorrections>[0]['resolutions'] = [
    { period: 0, line: 0, resolution: { type: 'maintenance' } },
    {
      period: 0,
      line: 1,
      resolution: {
        type: 'choice',
        options: [{ type: 'financing', id: 'julkisivu' }],
      },
    },
    {
      period: 0,
      line: 2,
      resolution: {
        type: 'choice',
        options: [{ type: 'financing', id: 'hissi' }],
      },
    },
  ],
) {
  const onSaved = vi.fn(() => Promise.resolve())
  const onClose = vi.fn()
  render(
    <ChargeInvoiceCorrections
      propertyId="flat"
      documentId="doc"
      documentName="Vastikkeet 2026"
      streetAddress="Koivupolku 7 A 4"
      today="2026-12-25"
      reading={reading}
      version="v1"
      resolutions={resolutions}
      labels={labels}
      onClose={onClose}
      onSaved={onSaved}
    />,
  )
  return { user: userEvent.setup(), onSaved, onClose }
}

beforeEach(() => {
  saveChargeInvoiceCorrections.mockReset()
})

describe("Correcting a charge invoice's reading", () => {
  test('the page shows each period with its sums and lines', () => {
    setup()

    expect(
      screen.getByRole('heading', { name: 'Period 01/07/2026–30/06/2027' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        "The invoice's total €309.00, the lines together €309.00",
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('textbox', {
        name: 'Amount (€/month): Hoitovastike',
      }),
    ).toHaveValue('228.00')
    // The project fee has no choice.
    expect(
      screen.getByText('Projektimaksu: not suggested as a charge'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: /Projektimaksu/ })).toBeNull()
  })

  test('a line whose name is unknown is named by its type', () => {
    setup(
      invoice([
        invoicePeriod([
          line('water', '', 4800),
          line('telecom', '', 700),
          line('project', '', 1000),
        ]),
      ]),
      [],
    )

    expect(
      screen.getByRole('textbox', { name: 'Amount (€/month): Water charge' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('combobox', {
        name: 'Which charge: Telecommunications',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Project fee: not suggested as a charge'),
    ).toBeInTheDocument()
  })

  test('a line that needs a choice starts unchosen, the others are matched', () => {
    setup()

    expect(
      screen.getByRole('combobox', { name: 'Which charge: Hoitovastike' }),
    ).toHaveValue('maintenance')
    expect(
      screen.getByRole('combobox', { name: 'Which charge: Pääomavastike 4' }),
    ).toHaveValue('')
  })

  test('Choosing the charge of a line', async () => {
    saveChargeInvoiceCorrections.mockResolvedValue({ ok: true })
    const { user, onSaved } = setup()

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Which charge: Pääomavastike 4' }),
      'Julkisivu',
    )
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Which charge: Pääomavastike 5' }),
      'Hissi',
    )
    await user.click(screen.getByRole('button', { name: 'Save corrections' }))

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalled()
    })
    const input = saveChargeInvoiceCorrections.mock.calls[0]?.[0] as {
      data: { periods: { lines: { target: string | null }[] }[] }
    }
    expect(input.data.periods[0]?.lines.map((l) => l.target)).toEqual([
      null,
      'julkisivu',
      'hissi',
      null,
    ])
  })

  test('Leaving a line out', async () => {
    saveChargeInvoiceCorrections.mockResolvedValue({ ok: true })
    const { user } = setup()

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Which charge: Hoitovastike' }),
      'Not recorded',
    )
    await user.click(screen.getByRole('button', { name: 'Save corrections' }))

    await waitFor(() => {
      expect(saveChargeInvoiceCorrections).toHaveBeenCalled()
    })
    const input = saveChargeInvoiceCorrections.mock.calls[0]?.[0] as {
      data: { periods: { lines: { target: string | null }[] }[] }
    }
    expect(input.data.periods[0]?.lines[0]?.target).toBe('skip')
  })

  test('A correction changes only the typed amount', async () => {
    saveChargeInvoiceCorrections.mockResolvedValue({ ok: true })
    const { user } = setup()

    const field = screen.getByRole('textbox', {
      name: 'Amount (€/month): Hoitovastike',
    })
    await user.clear(field)
    await user.type(field, '230,00')
    await user.click(screen.getByRole('button', { name: 'Save corrections' }))

    await waitFor(() => {
      expect(saveChargeInvoiceCorrections).toHaveBeenCalled()
    })
    const input = saveChargeInvoiceCorrections.mock.calls[0]?.[0] as {
      data: { periods: { lines: { amount: string | null }[] }[] }
    }
    expect(input.data.periods[0]?.lines.map((l) => l.amount)).toEqual([
      '230,00',
      null,
      null,
      null,
    ])
  })

  test('the sum follows the typed amounts', async () => {
    const { user } = setup()

    const field = screen.getByRole('textbox', {
      name: 'Amount (€/month): Hoitovastike',
    })
    await user.clear(field)
    expect(screen.queryByText(/the lines together/)).toBeNull()
    await user.type(field, '230,00')

    expect(
      screen.getByText(
        "The invoice's total €309.00, the lines together €311.00",
      ),
    ).toBeInTheDocument()
  })

  test('an emptied amount is refused, one never read may stay empty', async () => {
    saveChargeInvoiceCorrections.mockResolvedValue({ ok: true })
    const { user, onSaved } = setup(
      invoice([
        invoicePeriod([
          line('maintenance', 'Hoitovastike', 22800),
          line('water', 'Vesimaksu', null),
        ]),
      ]),
      [],
    )
    const field = screen.getByRole('textbox', {
      name: 'Amount (€/month): Hoitovastike',
    })

    await user.clear(field)
    await user.click(screen.getByRole('button', { name: 'Save corrections' }))

    expect(field).toBeInvalid()
    expect(
      screen.getByRole('textbox', { name: 'Amount (€/month): Vesimaksu' }),
    ).toBeValid()
    expect(saveChargeInvoiceCorrections).not.toHaveBeenCalled()

    await user.type(field, '228')
    await user.click(screen.getByRole('button', { name: 'Save corrections' }))

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalled()
    })
  })

  test('Setting a missing start', async () => {
    saveChargeInvoiceCorrections
      .mockResolvedValueOnce({
        ok: false,
        reason: 'charge_invoice_start_required',
      })
      .mockResolvedValueOnce({ ok: true })
    const { user, onSaved } = setup(
      invoice([
        invoicePeriod([line('maintenance', 'Hoitovastike', 22800)], {
          start: null,
          end: null,
        }),
      ]),
      [],
    )
    expect(
      screen.getByRole('heading', { name: 'Period without a start date' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Save corrections' }))

    expect(
      await screen.findByText('Choose the month the charges apply from.'),
    ).toBeInTheDocument()
    expect(onSaved).not.toHaveBeenCalled()

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Month' }),
      'July',
    )
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Year' }),
      '2026',
    )
    await user.click(screen.getByRole('button', { name: 'Save corrections' }))

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalled()
    })
    const second = saveChargeInvoiceCorrections.mock.calls[1]?.[0] as {
      data: { periods: { start: string | null }[] }
    }
    expect(second.data.periods[0]?.start).toBe('2026-07')
  })

  test('cancelling leaves without saving', async () => {
    const { user, onClose } = setup()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onClose).toHaveBeenCalled()
    expect(saveChargeInvoiceCorrections).not.toHaveBeenCalled()
  })

  test('a refusal is shown', async () => {
    saveChargeInvoiceCorrections.mockResolvedValue({
      ok: false,
      reason: 'amount_changed',
    })
    const { user, onSaved } = setup()

    await user.click(screen.getByRole('button', { name: 'Save corrections' }))

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(onSaved).not.toHaveBeenCalled()
  })
})
