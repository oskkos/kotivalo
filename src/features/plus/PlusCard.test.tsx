import { render, screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { PlusCard } from './PlusCard'

// jsdom's browser language is English.
const free = {
  hasPlus: false,
  counted: 1,
  limit: 1,
  usedBytes: 31_457_280 + 12_582_912,
  limitBytes: 104_857_600,
}

describe('The Kotivalo Plus card on the account page', () => {
  test('A free user sees the free tier and their use', () => {
    render(<PlusCard status={free} />)

    const card = screen.getByRole('region', { name: 'Free version' })
    expect(card).toHaveTextContent('One flat and 100 MB of storage')
    expect(card).toHaveTextContent('Flats 1 of 1')
    expect(card).toHaveTextContent('Storage used 42 MB of 100 MB')
    expect(card).toHaveTextContent(
      "Kotivalo Plus has no limit on flats, 5 GB of storage, reminders by email and as notifications, the change history, the statistics, receipt and charge invoice reading, rent invoices, tax questions and notifications of others' changes.",
    )
  })

  test('A Plus user sees Plus', () => {
    render(
      <PlusCard
        status={{
          hasPlus: true,
          counted: 0,
          limit: 1,
          usedBytes: 1_073_741_824,
          limitBytes: 5_368_709_120,
        }}
      />,
    )

    const card = screen.getByRole('region', { name: 'Kotivalo Plus' })
    expect(card).toHaveTextContent(
      "No limit on flats, 5 GB of storage, reminders by email and as notifications, the change history, the statistics, receipt and charge invoice reading, rent invoices, tax questions and notifications of others' changes",
    )
    expect(card).toHaveTextContent('Storage used 1 GB of 5 GB')
    expect(card).not.toHaveTextContent('Flats')
  })

  test('Being over the limit shows on the card', () => {
    render(<PlusCard status={{ ...free, counted: 3 }} />)

    expect(screen.getByRole('region')).toHaveTextContent('Flats 3 of 1')
  })
})

describe('The Plus mark on the Plus card', () => {
  test('a Plus user has a named mark before the title', () => {
    render(
      <PlusCard
        status={{
          hasPlus: true,
          counted: 0,
          limit: 1,
          usedBytes: 0,
          limitBytes: 5_368_709_120,
        }}
      />,
    )

    const card = screen.getByRole('region', { name: 'Kotivalo Plus' })
    expect(
      within(card).getByRole('img', { name: 'Kotivalo Plus' }),
    ).toBeVisible()
  })

  test('a free user has a decorative mark on the line on what Plus includes', () => {
    render(<PlusCard status={free} />)

    const card = screen.getByRole('region', { name: 'Free version' })
    expect(within(card).queryByRole('img')).toBeNull()
    const line = within(card).getByText(/Kotivalo Plus has no limit on flats/)
    expect(line.previousElementSibling?.querySelector('svg')).not.toBeNull()
  })
})
