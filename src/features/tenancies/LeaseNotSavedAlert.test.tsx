import { render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { LeaseNotSavedAlert } from './LeaseNotSavedAlert'

// The tests' language is English.
describe('Attaching the lease on the new tenant form', () => {
  test('The notice names the reason the lease was not saved', () => {
    render(<LeaseNotSavedAlert reason="storage_quota_full" />)
    expect(screen.getByText('The lease was not saved')).toBeVisible()
    expect(
      screen.getByText(/The tenant was added, but the lease was not saved/),
    ).toBeVisible()
    expect(screen.getByText(/storage/i)).toBeVisible()
  })
})
