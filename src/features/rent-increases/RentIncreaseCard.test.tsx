import { render, screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { RentIncreaseCard } from './RentIncreaseCard'
import type { RentIncreaseTerms } from './terms'

// The tests' language is English, so the card is in English.

const percentage: RentIncreaseTerms = {
  tenancyId: 't1',
  reviewMonth: 1,
  firstYear: 2027,
  method: 'percentage',
  percentage: 300,
  referenceMonth: null,
  referenceFigure: null,
  referenceRent: null,
}

function setup(
  terms: RentIncreaseTerms | null,
  today: string,
  validTo: string | null = null,
) {
  render(
    <RentIncreaseCard
      tenancy={{ validTo }}
      terms={terms}
      rents={[{ validFrom: '2024-01-01' }]}
      today={today}
    />,
  )
  return within(screen.getByRole('region', { name: 'Rent increase' }))
}

/** The value of a row, by its label. */
const value = (card: ReturnType<typeof setup>, label: string) =>
  card.getByText(label, { exact: true }).nextElementSibling

describe('The rent increase card on the tenancy page', () => {
  test('The card with a percentage', () => {
    const card = setup(percentage, '2027-03-01')
    expect(value(card, 'Review')).toHaveTextContent(/^yearly on /)
    expect(value(card, 'Increase method')).toHaveTextContent('3% a year')
    expect(value(card, 'Next review')).toHaveTextContent('01/01/2028')
    expect(card.queryByText('First review year')).toBeNull()
  })

  test('An ended tenancy shows its terms without a next review', () => {
    const card = setup(percentage, '2027-02-01', '2026-12-31')
    expect(value(card, 'Review')).toHaveTextContent(/^yearly on /)
    expect(value(card, 'Increase method')).toHaveTextContent('3% a year')
    expect(card.queryByText('Next review')).toBeNull()
  })

  test('other terms say that no rent is worked out', () => {
    const card = setup(
      { ...percentage, method: 'other', percentage: null },
      '2027-03-01',
    )
    expect(value(card, 'Increase method')).toHaveTextContent('Other')
    expect(card.getByText(/doesn't work out a new rent/)).toBeVisible()
  })
})
