import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { ChooseActiveFlatCard } from './ChooseActiveFlatCard'
import { FreeLimitNotice } from './FreeLimitNotice'
import { PlanChip } from './PlanChip'
import { ReadOnlyBand } from './ReadOnlyBand'

// jsdom's browser language is English.
const navigate = vi.fn()
const invalidate = vi.fn()
vi.mock('@tanstack/react-router', () => ({
  useRouter: () => ({ navigate, invalidate }),
  Link: ({ children }: { children: React.ReactNode }) => (
    <a href="/">{children}</a>
  ),
}))

const functions = vi.hoisted(() => ({ chooseActiveFlat: vi.fn() }))
vi.mock('./functions', () => functions)

const flats = [
  { id: 'koivu', streetAddress: 'Koivupolku 7 A 4' },
  { id: 'kuusi', streetAddress: 'Kuusikuja 3 B 12' },
  { id: 'ranta', streetAddress: 'Rantatie 12 C 30' },
]

beforeEach(() => {
  navigate.mockReset()
  invalidate.mockReset()
  functions.chooseActiveFlat.mockReset()
})

describe('Choosing the active flat', () => {
  test('the card explains the choice and opens the dialog with every flat', () => {
    render(<ChooseActiveFlatCard flats={flats} />)

    const card = screen.getByRole('region', { name: 'Choose your active flat' })
    expect(card).toHaveTextContent("The choice can't be changed later.")
    fireEvent.click(within(card).getByRole('button', { name: 'Choose a flat' }))

    const dialog = screen.getByRole('dialog', {
      name: 'Choose your active flat',
    })
    expect(
      within(dialog)
        .getAllByRole('radio')
        .map((radio) => radio.closest('label')?.textContent),
    ).toEqual(['Koivupolku 7 A 4', 'Kuusikuja 3 B 12', 'Rantatie 12 C 30'])
    expect(
      within(dialog).getByRole('button', { name: 'Confirm the choice' }),
    ).toBeDisabled()
  })

  test('confirming lands on the list with a notice naming the flat', async () => {
    functions.chooseActiveFlat.mockResolvedValue({ ok: true })
    render(<ChooseActiveFlatCard flats={flats} />)
    fireEvent.click(screen.getByRole('button', { name: 'Choose a flat' }))
    const dialog = screen.getByRole('dialog')

    fireEvent.click(
      within(dialog).getByRole('radio', { name: 'Kuusikuja 3 B 12' }),
    )
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Confirm the choice' }),
    )

    await vi.waitFor(() => {
      expect(navigate).toHaveBeenCalledWith({
        to: '/',
        state: { notice: 'Kuusikuja 3 B 12 is now your active flat' },
      })
    })
    expect(functions.chooseActiveFlat).toHaveBeenCalledWith({
      data: { propertyId: 'kuusi' },
    })
  })

  test('a closed choice shows its alert', async () => {
    functions.chooseActiveFlat.mockResolvedValue({
      ok: false,
      reason: 'active_flat_choice_closed',
    })
    render(<ChooseActiveFlatCard flats={flats} />)
    fireEvent.click(screen.getByRole('button', { name: 'Choose a flat' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Koivupolku 7 A 4' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirm the choice' }))

    expect(
      await screen.findByText("The active flat can't be changed"),
    ).toBeInTheDocument()
    expect(navigate).not.toHaveBeenCalled()
  })

  test('cancelling closes the dialog and chooses nothing', () => {
    render(<ChooseActiveFlatCard flats={flats} />)
    fireEvent.click(screen.getByRole('button', { name: 'Choose a flat' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Kuusikuja 3 B 12' }))

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(functions.chooseActiveFlat).not.toHaveBeenCalled()
  })
})

describe('Read-only and covered flats in the app', () => {
  test('the new flat page at the limit has the Plus line', () => {
    render(<FreeLimitNotice forSale={false} />)

    const line = screen.getByText('Kotivalo Plus has no limit on flats.')
    expect(line.previousElementSibling?.querySelector('svg')).not.toBeNull()
  })

  test('the band offers the choice with the flat selected while it is open', () => {
    render(<ReadOnlyBand reason="plan" propertyId="ranta" choices={flats} />)

    const band = screen.getByRole('region', { name: 'Read-only' })
    expect(band).toHaveTextContent("This flat's data stays visible")
    const plusLine = within(band).getByText(
      'Kotivalo Plus has no limit on flats.',
    )
    expect(plusLine.previousElementSibling?.querySelector('svg')).not.toBeNull()
    fireEvent.click(
      within(band).getByRole('button', { name: 'Make it active' }),
    )

    expect(
      screen.getByRole('radio', { name: 'Rantatie 12 C 30' }),
    ).toBeChecked()
  })

  test('the band offers no choice once it is made', () => {
    render(<ReadOnlyBand reason="plan" propertyId="koivu" choices={[]} />)

    expect(screen.queryByRole('button', { name: 'Make it active' })).toBeNull()
  })

  test('the chips: read-only, Plus, and nothing for other flats', () => {
    const { rerender } = render(<PlanChip standing="readOnly" />)
    expect(screen.getByText('Read-only')).toBeInTheDocument()

    rerender(<PlanChip standing="covered" />)
    const chip = screen.getByText('Plus')
    expect(chip).toBeInTheDocument()
    // The mark is decorative: the word Plus names the chip.
    expect(chip.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')

    for (const standing of ['plus', 'active', 'recorder'] as const) {
      rerender(<PlanChip standing={standing} />)
      expect(screen.queryByText('Plus')).toBeNull()
      expect(screen.queryByText('Read-only')).toBeNull()
    }
  })

  test("a member's flats: read-only without the right or the owners' plan, Plus on a covered one", () => {
    const { rerender } = render(<PlanChip standing="member" covered />)
    expect(screen.getByText('Read-only')).toBeInTheDocument()
    expect(screen.queryByText('Plus')).toBeNull()

    rerender(<PlanChip standing="recorderReadOnly" />)
    expect(screen.getByText('Read-only')).toBeInTheDocument()

    rerender(<PlanChip standing="recorder" covered />)
    expect(screen.getByText('Plus')).toBeInTheDocument()

    rerender(<PlanChip standing="recorder" covered hasPlus />)
    expect(screen.queryByText('Plus')).toBeNull()

    rerender(<PlanChip standing="recorder" />)
    expect(screen.queryByText('Plus')).toBeNull()
    expect(screen.queryByText('Read-only')).toBeNull()
  })

  test("the band says why: no recording rights, or the owners can't record", () => {
    const { rerender } = render(
      <ReadOnlyBand reason="noRight" propertyId="ranta" choices={flats} />,
    )
    expect(
      screen.getByText(/An owner can give you recording rights/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Make it active' })).toBeNull()
    expect(screen.queryByText(/no limit on flats/)).toBeNull()

    rerender(
      <ReadOnlyBand reason="owners" propertyId="ranta" choices={flats} />,
    )
    expect(screen.getByText(/read-only for its owners/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Make it active' })).toBeNull()
  })
})
