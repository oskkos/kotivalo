import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { ChangeHistoryPage } from './ChangeHistoryPage'
import { getChangeHistory } from './functions'
import type { ChangeView } from './view'

vi.mock('@tanstack/react-router', () => ({
  createLink:
    () =>
    ({ children, to }: { children: ReactNode; to: string }) => (
      <a href={to}>{children}</a>
    ),
}))
vi.mock('./functions', () => ({ getChangeHistory: vi.fn() }))

const change = (id: string, kind: ChangeView['kind']): ChangeView => ({
  id,
  kind,
  createdAt: new Date(Date.UTC(2027, 0, 15, 12, 30)),
  own: false,
  actorName: 'Jussi',
  details: null,
  subjectId: null,
  paymentTenancyId: null,
})

beforeEach(() => {
  vi.mocked(getChangeHistory).mockReset()
})

describe('The change history page', () => {
  test('The whole history', async () => {
    vi.mocked(getChangeHistory).mockResolvedValue({
      ok: true,
      changes: [change('c2', 'document.deleted')],
      next: null,
    })
    const onBack = vi.fn()
    render(
      <ChangeHistoryPage
        propertyId="flat"
        first={{
          changes: [change('c1', 'document.added')],
          next: { createdAt: 5, id: 'c1' },
        }}
        onBack={onBack}
      />,
    )

    expect(
      screen.getByRole('heading', { name: 'Change history' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: 'Show more' }))

    await waitFor(() => {
      expect(screen.getAllByRole('listitem')).toHaveLength(2)
    })
    expect(getChangeHistory).toHaveBeenCalledWith({
      data: { propertyId: 'flat', before: { createdAt: 5, id: 'c1' } },
    })
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()

    fireEvent.click(
      screen.getByRole('button', { name: "Back to the flat's details" }),
    )
    expect(onBack).toHaveBeenCalled()
  })

  test('a failed load shows the reason and keeps the changes and the button', async () => {
    vi.mocked(getChangeHistory).mockResolvedValue({
      ok: false,
      reason: 'property_not_found',
    })
    render(
      <ChangeHistoryPage
        propertyId="flat"
        first={{
          changes: [change('c1', 'document.added')],
          next: { createdAt: 5, id: 'c1' },
        }}
        onBack={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Show more' }))

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    expect(
      screen.getByRole('button', { name: 'Show more' }),
    ).toBeInTheDocument()
  })

  test('the last page has no Show more, and no changes says so', () => {
    render(
      <ChangeHistoryPage
        propertyId="flat"
        first={{ changes: [], next: null }}
        onBack={vi.fn()}
      />,
    )

    expect(screen.getByText('No changes yet')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()
  })
})
