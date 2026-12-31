import { render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, test, vi } from 'vitest'
import type { ListedEntry } from './entries'
import { WhatsNewPage } from './WhatsNewPage'
import { WhatsNewRow } from './WhatsNewRow'

// The tests' language is English. An anchor stands in for the router's link.
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...rest }: { to: string; children?: ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}))

const bigJanuary: ListedEntry = {
  id: 'rent-increase',
  month: '2027-01',
  size: 'big',
  plus: false,
  guide: 'vuokrankorotus',
}
const improvement: ListedEntry = {
  id: 'wide-screens',
  month: '2026-12',
  size: 'improvement',
  plus: false,
}
const plusBig: ListedEntry = {
  id: 'statistics',
  month: '2026-12',
  size: 'big',
  plus: true,
  guide: 'tilasto',
}

const month = (name: string) => within(screen.getByRole('region', { name }))

describe('What is new on the account page', () => {
  test('The row names the newest big entry', () => {
    render(<WhatsNewRow entries={[improvement, plusBig]} />)

    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      '/account/whats-new',
    )
    expect(screen.getByRole('link')).toHaveTextContent('Statistics')
  })
})

describe('The page of what is new', () => {
  test('The months are in order', () => {
    render(
      <WhatsNewPage
        seen="rent-increase"
        onSeen={vi.fn()}
        entries={[bigJanuary, improvement, plusBig]}
      />,
    )

    expect(
      screen
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(['January 2027', 'December 2026'])
    expect(
      month('January 2027').queryByRole('heading', { name: 'Also improved' }),
    ).not.toBeInTheDocument()
    expect(
      month('December 2026')
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(['Statistics', 'Also improved'])
  })

  test('A big Plus entry has the mark by its name', () => {
    render(
      <WhatsNewPage seen="statistics" onSeen={vi.fn()} entries={[plusBig]} />,
    )

    expect(
      screen.getByRole('img', { name: 'Kotivalo Plus' }),
    ).toBeInTheDocument()
  })

  test('marks the newest entry as seen, only when it is newer', () => {
    const onSeen = vi.fn()
    const { rerender } = render(
      <WhatsNewPage
        seen="statistics"
        onSeen={onSeen}
        entries={[bigJanuary, plusBig]}
      />,
    )
    expect(onSeen).toHaveBeenCalledExactlyOnceWith('rent-increase')

    onSeen.mockClear()
    rerender(
      <WhatsNewPage
        seen="rent-increase"
        onSeen={onSeen}
        entries={[bigJanuary, plusBig]}
      />,
    )
    expect(onSeen).not.toHaveBeenCalled()
  })
})
