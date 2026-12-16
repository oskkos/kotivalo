import { render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, test, vi } from 'vitest'
import { BottomNav } from './BottomNav'

// jsdom's browser language is English. Links need a router; an anchor is
// enough here.
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...rest }: { to: string; children?: ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}))

// jsdom's window is 1024 px wide, where CSS hides the bar (the side
// navigation takes its place), so the queries include hidden elements.
describe('bottom navigation', () => {
  test('marks the current page and links the five items', () => {
    render(<BottomNav current="account" />)
    const nav = screen.getByLabelText('Main navigation')
    expect(nav.tagName).toBe('NAV')
    const links = within(nav).getAllByRole('link', { hidden: true })
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/',
      '/statistics',
      '/transactions/new',
      '/year-summary',
      '/account',
    ])
    expect(
      within(nav).getByRole('link', { name: 'Account', hidden: true }),
    ).toHaveAttribute('aria-current', 'page')
    expect(
      within(nav).getByRole('link', { name: 'Flats', hidden: true }),
    ).not.toHaveAttribute('aria-current')
    expect(
      within(nav).getByRole('link', { name: 'New entry', hidden: true }),
    ).toBeInTheDocument()
  })

  test('marks Statistics on the statistics page', () => {
    render(<BottomNav current="statistics" />)
    expect(
      screen.getByRole('link', { name: 'Statistics', hidden: true }),
    ).toHaveAttribute('aria-current', 'page')
  })

  test('marks Taxes on the year summary', () => {
    render(<BottomNav current="year-summary" />)
    expect(
      screen.getByRole('link', { name: 'Taxes', hidden: true }),
    ).toHaveAttribute('aria-current', 'page')
  })
})
