import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { setTenancyRent } from './functions'
import type { FormFigures } from '#/features/rent-increases/form-suggestion'
import type { RentIncreaseTerms } from '#/features/rent-increases/terms'
import type { Tenancy } from './tenancy.repository.server'
import { TenancyRentForm } from './TenancyRentForm'

// The tests' language is English, so the form is in English.
vi.mock('#/lib/client-log', () => ({ clientLog: { error: vi.fn() } }))
vi.mock('./functions', () => ({ setTenancyRent: vi.fn() }))
vi.mock('#/features/recurring-amounts/functions', () => ({}))
const save = vi.mocked(setTenancyRent)

const aino: Tenancy = {
  id: 't1',
  propertyId: 'flat',

  tenants: [{ firstName: 'Aino', lastName: 'Koski', phone: null, email: null }],
  contractType: 'open_ended',
  contractMade: '2025-02-12',
  validFrom: '2025-03-01',
  validTo: null,
  termEnd: null,
  dueDay: 5,
  noticeGivenBy: null,
  noticeDate: null,
}

const indexTerms: RentIncreaseTerms = {
  tenancyId: 't1',
  reviewMonth: 1,
  firstYear: 2027,
  method: 'index',
  percentage: null,
  referenceMonth: '2023-12-01',
  referenceFigure: 2316,
  referenceRent: 90000,
}
const ready: FormFigures = {
  state: 'ready',
  latest: { month: '2026-11-01', figure: 2409 },
  yearEarlier: { month: '2025-11-01', figure: 2333 },
  previous: null,
  all: null,
}

function setup({
  terms = null,
  figures = null,
  rent = 89000,
}: {
  terms?: RentIncreaseTerms | null
  figures?: FormFigures | null
  rent?: number
} = {}) {
  const user = userEvent.setup()
  const onDone = vi.fn(() => Promise.resolve())
  render(
    <TenancyRentForm
      propertyId="flat"
      address="Kuusikuja 3 B 12"
      tenancy={aino}
      rents={[{ validFrom: '2025-03-01', validTo: null, value: rent }]}
      terms={terms}
      figures={figures}
      today="2026-11-22"
      onDone={onDone}
      onClose={vi.fn()}
    />,
  )
  return { user, onDone }
}

const box = (name: string) => screen.getByRole('textbox', { name })

beforeEach(() => {
  save.mockReset()
})

describe("Changing a tenancy's rent", () => {
  test('The form shows the difference', async () => {
    const { user } = setup()
    expect(screen.getByRole('heading', { name: 'Change rent' })).toBeVisible()
    await user.type(box('New amount (€/month)'), '920')
    await user.type(box('Valid from'), '01/03/2027')
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('+€30.00/month (+3.4%)')
    expect(status).toHaveTextContent(
      'In 2027, rental income goes up by €300.00 over 10 months',
    )
  })

  test('saves the rent and the date as typed', async () => {
    save.mockResolvedValue({ ok: true })
    const { user, onDone } = setup()
    await user.type(box('New amount (€/month)'), '920')
    await user.type(box('Valid from'), '01/03/2027')
    await user.click(screen.getByRole('button', { name: 'Save change' }))
    await waitFor(() => {
      expect(onDone).toHaveBeenCalled()
    })
    expect(save).toHaveBeenCalledWith({
      data: {
        propertyId: 'flat',
        tenancyId: 't1',
        amount: '920',
        from: '01/03/2027',
      },
    })
  })

  test("a server's date reason shows under the date", async () => {
    save.mockResolvedValue({ ok: false, reason: 'rent_date_after_tenancy' })
    const { user } = setup()
    await user.type(box('New amount (€/month)'), '920')
    await user.type(box('Valid from'), '01/02/2027')
    await user.click(screen.getByRole('button', { name: 'Save change' }))
    expect(
      await screen.findByText(
        "The date can't be after the tenancy's last day.",
      ),
    ).toBeVisible()
  })
})

describe('The suggestion in the rent form', () => {
  const radio = (name: RegExp) => screen.getByRole('radio', { name })
  const amount = () => box('New amount (€/month)')

  test('Typing another amount', async () => {
    save.mockResolvedValue({ ok: true })
    const { user, onDone } = setup({
      terms: indexTerms,
      figures: ready,
      rent: 90000,
    })
    expect(radio(/^Latest year/)).toBeChecked()
    expect(amount()).toHaveValue('929.32')
    await user.clear(amount())
    await user.type(amount(), '950')
    expect(radio(/^Other amount/)).toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Save change' }))
    await waitFor(() => {
      expect(onDone).toHaveBeenCalled()
    })
    // The month the suggestion used goes along whatever the amount.
    expect(save).toHaveBeenCalledWith({
      data: {
        propertyId: 'flat',
        tenancyId: 't1',
        amount: '950',
        from: '01/01/2027',
        indexMonth: '2026-11',
      },
    })
  })

  test('Other terms show no suggestion', () => {
    setup({
      terms: {
        ...indexTerms,
        method: 'other',
        referenceMonth: null,
        referenceFigure: null,
        referenceRent: null,
      },
    })
    expect(screen.queryByRole('radio')).toBeNull()
    expect(
      screen.queryByRole('region', { name: /^Suggestion/ }),
    ).not.toBeInTheDocument()
    expect(amount()).toHaveValue('')
  })

  test('only the whole change is offered and chosen when the latest year is above it', () => {
    setup({ terms: indexTerms, figures: ready, rent: 93000 })
    expect(screen.queryByRole('radio', { name: /^Latest year/ })).toBeNull()
    expect(radio(/^Whole change/)).toBeChecked()
    expect(amount()).toHaveValue('936.14')
  })

  test('another amount empties the field, and a typed date stays', async () => {
    const { user } = setup({ terms: indexTerms, figures: ready, rent: 90000 })
    await user.clear(box('Valid from'))
    await user.type(box('Valid from'), '01/02/2027')
    await user.click(radio(/^Other amount/))
    expect(amount()).toHaveValue('')
    await user.click(radio(/^Whole change/))
    expect(amount()).toHaveValue('936.14')
    expect(box('Valid from')).toHaveValue('01/02/2027')
  })

  test('an emptied date is filled in by choosing an option', async () => {
    const { user } = setup({ terms: indexTerms, figures: ready, rent: 90000 })
    await user.clear(box('Valid from'))
    await user.click(radio(/^Whole change/))
    expect(box('Valid from')).toHaveValue('01/01/2027')
  })

  test('figures that could not be read are said, with no options', async () => {
    save.mockResolvedValue({ ok: true })
    const { user } = setup({
      terms: indexTerms,
      figures: { state: 'unavailable' },
    })
    expect(
      screen.getByText(/^The index's point figures couldn't be read/),
    ).toBeVisible()
    expect(screen.queryByRole('radio')).toBeNull()
    await user.type(amount(), '920')
    await user.type(box('Valid from'), '01/03/2027')
    await user.click(screen.getByRole('button', { name: 'Save change' }))
    await waitFor(() => {
      expect(save).toHaveBeenCalled()
    })
    expect(save.mock.calls[0]?.[0]).not.toHaveProperty('data.indexMonth')
  })
})
