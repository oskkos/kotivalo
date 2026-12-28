import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { setFinancingTreatment, undoFinancingTreatment } from './functions'
import type { RecurringAmountsView } from './recurring-amounts.server'
import { TreatmentForm } from './TreatmentForm'

// jsdom's browser language is English, so the form is in English.
vi.mock('#/lib/client-log', () => ({ clientLog: { error: vi.fn() } }))
vi.mock('./functions', () => ({
  setFinancingTreatment: vi.fn(),
  undoFinancingTreatment: vi.fn(),
}))
const save = vi.mocked(setFinancingTreatment)
const undo = vi.mocked(undoFinancingTreatment)

afterEach(() => {
  vi.clearAllMocks()
})

const view: RecurringAmountsView = {
  role: 'owner',
  recording: false,
  canRecord: true,
  today: '2026-11-21',
  ownershipStart: '2025-03-01',
  capitalised: 0,
  exceptions: {},
  amounts: { maintenance_charge: [] },
  financingCharges: [],
  treatments: [],
}

function setup(
  data = view,
  more: Partial<ComponentProps<typeof TreatmentForm>> = {},
) {
  const user = userEvent.setup()
  const onDone = vi.fn(() => Promise.resolve())
  render(
    <TreatmentForm
      propertyId="flat"
      view={data}
      address="Kuusikuja 3 B 12"
      onDone={onDone}
      onClose={vi.fn()}
      {...more}
    />,
  )
  return { user, onDone }
}

describe('The financing charge treatment', () => {
  test('choosing a treatment explains it, and saving sends it', async () => {
    save.mockResolvedValue({ ok: true })
    const { user, onDone } = setup()
    await user.click(screen.getByRole('button', { name: 'Placed in reserve' }))
    expect(
      screen.getByText(/added to the flat's acquisition cost/),
    ).toBeVisible()
    await user.type(
      screen.getByRole('textbox', { name: 'Valid from' }),
      '01/03/2025',
    )
    await user.click(screen.getByRole('button', { name: 'Save treatment' }))
    expect(save).toHaveBeenCalledWith({
      data: {
        propertyId: 'flat',
        treatment: 'capitalised',
        from: '01/03/2025',
      },
    })
    expect(onDone).toHaveBeenCalled()
  })

  test('a treatment must be chosen', async () => {
    const { user } = setup()
    await user.type(
      screen.getByRole('textbox', { name: 'Valid from' }),
      '01/03/2025',
    )
    await user.click(screen.getByRole('button', { name: 'Save treatment' }))
    expect(screen.getByText('Choose a treatment.')).toBeVisible()
    expect(save).not.toHaveBeenCalled()
  })

  test("the server's date reason is shown under the date", async () => {
    save.mockResolvedValue({
      ok: false,
      reason: 'amount_date_before_ownership',
    })
    const { user } = setup()
    await user.click(
      screen.getByRole('button', { name: 'Recorded as revenue' }),
    )
    await user.type(
      screen.getByRole('textbox', { name: 'Valid from' }),
      '01/01/2025',
    )
    await user.click(screen.getByRole('button', { name: 'Save treatment' }))
    expect(
      screen.getByText(
        "The date can't be before the month the flat's ownership began.",
      ),
    ).toBeVisible()
  })

  test('a date between two changes is refused with the dates that can be chosen', async () => {
    save.mockResolvedValue({
      ok: false,
      reason: 'treatment_date_between_changes',
    })
    const { user } = setup()
    await user.click(
      screen.getByRole('button', { name: 'Recorded as revenue' }),
    )
    await user.type(
      screen.getByRole('textbox', { name: 'Valid from' }),
      '01/06/2026',
    )
    await user.click(screen.getByRole('button', { name: 'Save treatment' }))
    expect(
      screen.getByText(
        'Choose a date before the first date in the history, or from the latest one onwards.',
      ),
    ).toBeVisible()
  })

  test('the history lists the treatments, newest first', () => {
    setup({
      ...view,
      treatments: [
        {
          validFrom: '2025-03-01',
          validTo: '2026-12-31',
          value: 'capitalised',
        },
        { validFrom: '2027-01-01', validTo: null, value: 'income_recognised' },
      ],
    })
    const rows = within(screen.getByRole('list', { name: 'History' }))
      .getAllByRole('listitem')
      .map((row) => row.textContent)
    expect(rows).toEqual([
      'From 01/01/2027Recorded as revenue',
      'From 01/03/2025Placed in reserve',
    ])
  })
})

describe('Undoing the latest treatment change', () => {
  const twoTreatments: RecurringAmountsView = {
    ...view,
    treatments: [
      { validFrom: '2025-03-01', validTo: '2026-12-31', value: 'capitalised' },
      { validFrom: '2027-01-01', validTo: null, value: 'income_recognised' },
    ],
  }

  test('undoing asks first and names the treatment that applies again', async () => {
    undo.mockResolvedValue({ ok: true })
    const { user, onDone } = setup(twoTreatments)
    await user.click(
      screen.getByRole('button', { name: 'Undo the latest change' }),
    )
    const dialog = screen.getByRole('dialog', {
      name: 'Undo the treatment from 01/01/2027?',
    })
    expect(dialog).toHaveTextContent(
      'The previous treatment, “Placed in reserve” from 01/03/2025, applies again.',
    )
    await user.click(
      within(dialog).getByRole('button', { name: 'Undo change' }),
    )
    expect(undo).toHaveBeenCalledWith({ data: { propertyId: 'flat' } })
    expect(onDone).toHaveBeenCalled()
  })

  test('the only treatment can be undone, and the dialog says it is removed', async () => {
    const { user } = setup({
      ...view,
      treatments: [
        { validFrom: '2025-03-01', validTo: null, value: 'capitalised' },
      ],
    })
    await user.click(
      screen.getByRole('button', { name: 'Undo the latest change' }),
    )
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'The treatment is removed. You can set it again from the right date.',
    )
  })

  test('there is nothing to undo without a treatment', () => {
    setup()
    expect(
      screen.queryByRole('button', { name: 'Undo the latest change' }),
    ).toBeNull()
  })
})

describe('Setting the treatment a document suggests', () => {
  test('The form opens filled in', () => {
    setup(view, {
      initial: { treatment: 'income_recognised', from: '2027-01-01' },
      fromDocument: true,
    })

    expect(
      screen.getByRole('button', { name: 'Recorded as revenue' }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('textbox', { name: 'Valid from' })).toHaveValue(
      '01/01/2027',
    )
    expect(screen.getByText(/filled in from the document/)).toBeVisible()
  })

  test('the note says the values come from the document', () => {
    setup(view, { initial: { treatment: 'capitalised' }, fromDocument: true })

    expect(screen.getByText(/filled in from the document/)).toBeVisible()
    expect(screen.getByRole('textbox', { name: 'Valid from' })).toHaveValue('')
  })

  test('the form without values opens as before, with no note', () => {
    setup()

    expect(screen.queryByText(/filled in from the document/)).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Valid from' })).toHaveValue('')
    expect(screen.queryAllByRole('button', { pressed: true })).toEqual([])
  })
})
