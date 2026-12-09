import { render, screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { ReasonAlert } from './ReasonAlert'

// jsdom's browser language is English.
describe('The Plus mark in the app', () => {
  test('A full storage alert is marked', () => {
    render(<ReasonAlert reason="storage_quota_full" />)

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Storage is full')
    expect(alert).toHaveTextContent('Kotivalo Plus has 5 GB of storage.')
    expect(alert.querySelector('svg[viewBox="0 0 64 64"]')).not.toBeNull()
  })

  test('The free flat limit alert says Plus has no flat limit once', () => {
    render(<ReasonAlert reason="free_flat_limit" />)

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent(
      "Archived flats and flats that Kotivalo Plus covers don't count.",
    )
    expect(
      within(alert).getAllByText(/Kotivalo Plus has no limit on flats/),
    ).toHaveLength(1)
    expect(alert.querySelector('svg[viewBox="0 0 64 64"]')).not.toBeNull()
  })

  test('A reason that has nothing to do with Plus has no mark', () => {
    render(<ReasonAlert reason="network" />)

    expect(
      screen.getByRole('alert').querySelector('svg[viewBox="0 0 64 64"]'),
    ).toBeNull()
  })
})
