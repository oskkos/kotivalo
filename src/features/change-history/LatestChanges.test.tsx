import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, test, vi } from 'vitest'
import { ChangeHistoryPlusCard, LatestChanges } from './LatestChanges'
import type { ChangeView } from './view'

vi.mock('@tanstack/react-router', () => ({
  createLink:
    () =>
    ({ children, to }: { children: ReactNode; to: string }) => (
      <a href={to}>{children}</a>
    ),
}))

const change = (id: string): ChangeView => ({
  id,
  kind: 'document.added',
  createdAt: new Date(Date.UTC(2027, 0, 15, 12, 30)),
  own: false,
  actorName: 'Jussi',
  details: null,
  subjectId: id,
  paymentTenancyId: null,
})

describe('The latest changes on the flat details page', () => {
  test('shows the changes and a link to all of them', () => {
    render(
      <LatestChanges propertyId="flat" changes={[change('a'), change('b')]} />,
    )

    const section = screen.getByRole('region', { name: 'Latest changes' })
    expect(section).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByRole('link', { name: 'Show all' })).toHaveAttribute(
      'href',
      '/properties/$propertyId/changes',
    )
  })

  test('No changes yet', () => {
    render(<LatestChanges propertyId="flat" changes={[]} />)

    expect(screen.getByText('No changes yet')).toBeInTheDocument()
    expect(screen.queryByRole('listitem')).toBeNull()
  })
})

describe('The change history on a flat Plus doesn’t cover', () => {
  test('says that the change history comes with Kotivalo Plus, with the Plus mark', () => {
    render(<ChangeHistoryPlusCard />)

    const section = screen.getByRole('region', { name: 'Change history' })
    expect(section).toHaveTextContent(
      'The change history comes with Kotivalo Plus when an owner of the flat has it.',
    )
    expect(section.querySelector('svg')).not.toBeNull()
    expect(screen.queryByRole('listitem')).toBeNull()
  })
})
