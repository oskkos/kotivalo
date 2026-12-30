import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { setRentIncreaseTerms } from './functions'
import { RentIncreaseTermsForm } from './RentIncreaseTermsForm'
import type { MonthFigure } from './suggestion'
import type { RentIncreaseTerms } from './terms'

// The tests' language is English, so the form is in English.
vi.mock('#/lib/client-log', () => ({ clientLog: { error: vi.fn() } }))
vi.mock('./functions', () => ({
  setRentIncreaseTerms: vi.fn(),
  removeRentIncreaseTerms: vi.fn(),
}))
const save = vi.mocked(setRentIncreaseTerms)

const kept: MonthFigure[] = [
  { month: '2023-12-01', figure: 2316 },
  { month: '2024-11-01', figure: 2334 },
  { month: '2025-11-01', figure: 2333 },
]

const stored: RentIncreaseTerms = {
  tenancyId: 't1',
  reviewMonth: 3,
  firstYear: 2028,
  method: 'index',
  percentage: null,
  referenceMonth: '2023-12-01',
  referenceFigure: 2326,
  referenceRent: 90000,
}

function setup(
  terms: RentIncreaseTerms | null = null,
  figures: MonthFigure[] | null = kept,
) {
  const user = userEvent.setup()
  const onDone = vi.fn(() => Promise.resolve())
  render(
    <RentIncreaseTermsForm
      propertyId="flat"
      address="Kuusikuja 3 B 12"
      tenancy={{
        id: 't1',
        validFrom: '2024-01-01',
        tenants: [
          { firstName: 'Aino', lastName: 'Koski', phone: null, email: null },
        ],
      }}
      rents={[
        { validFrom: '2024-01-01', validTo: '2024-12-31', value: 90000 },
        { validFrom: '2025-01-01', validTo: null, value: 92000 },
      ]}
      terms={terms}
      figures={figures}
      today="2026-12-30"
      onDone={onDone}
      onClose={vi.fn()}
    />,
  )
  return { user, onDone }
}

const box = (name: string) => screen.getByRole('textbox', { name })
const select = (name: string) => screen.getByRole('combobox', { name })

async function chooseMonth(
  user: ReturnType<typeof userEvent.setup>,
  month: string,
  year: string,
) {
  await user.selectOptions(select('Month'), month)
  await user.selectOptions(select('Year'), year)
}

beforeEach(() => {
  save.mockReset()
})

describe('Setting rent increase terms', () => {
  test("adding starts from the tenancy's start month and the year after", () => {
    setup()
    expect(select('Review month')).toHaveDisplayValue('January')
    expect(box('First review year')).toHaveValue('2025')
    expect(box('Point figure')).toHaveValue('')
  })

  test('the figure and the rent follow the reference month', async () => {
    const { user } = setup()
    await chooseMonth(user, 'December', '2023')
    expect(box('Point figure')).toHaveValue('2316')
    // Before the tenancy's start: its first rent.
    expect(box('Reference rent (€/month)')).toHaveValue('900.00')
    await chooseMonth(user, 'November', '2025')
    expect(box('Point figure')).toHaveValue('2333')
    expect(box('Reference rent (€/month)')).toHaveValue('920.00')
  })

  test('an edited figure and rent stay when the month changes', async () => {
    const { user } = setup()
    await chooseMonth(user, 'December', '2023')
    await user.clear(box('Point figure'))
    await user.type(box('Point figure'), '2326')
    await user.clear(box('Reference rent (€/month)'))
    await user.type(box('Reference rent (€/month)'), '880')
    expect(
      screen.getByText("Statistics Finland's point figure is 2316."),
    ).toBeVisible()
    await chooseMonth(user, 'November', '2024')
    expect(box('Point figure')).toHaveValue('2326')
    expect(box('Reference rent (€/month)')).toHaveValue('880')
  })

  test('editing shows the stored terms and keeps the typed figure', async () => {
    const { user } = setup(stored)
    expect(select('Review month')).toHaveDisplayValue('March')
    expect(box('First review year')).toHaveValue('2028')
    expect(box('Point figure')).toHaveValue('2326')
    await chooseMonth(user, 'November', '2024')
    expect(box('Point figure')).toHaveValue('2326')
  })

  test('a reason is shown under its field and nothing is sent', async () => {
    const { user } = setup(null, null)
    await user.click(screen.getByRole('button', { name: 'Percentage' }))
    await user.type(box('Yearly increase (%)'), '25')
    await user.click(
      screen.getByRole('button', { name: 'Save rent increase terms' }),
    )
    expect(box('Yearly increase (%)')).toBeInvalid()
    expect(save).not.toHaveBeenCalled()
  })

  test('the values of the chosen method are sent', async () => {
    save.mockResolvedValue({ ok: true })
    const { user, onDone } = setup()
    await user.click(screen.getByRole('button', { name: 'Percentage' }))
    await user.type(box('Yearly increase (%)'), '3')
    await user.click(
      screen.getByRole('button', { name: 'Save rent increase terms' }),
    )
    await waitFor(() => {
      expect(onDone).toHaveBeenCalled()
    })
    expect(save.mock.calls[0]?.[0]).toMatchObject({
      data: {
        propertyId: 'flat',
        tenancyId: 't1',
        terms: { method: 'percentage', percentage: '3', firstYear: '2025' },
      },
    })
  })
})
