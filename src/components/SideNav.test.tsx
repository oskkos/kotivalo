import { render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, test, vi } from 'vitest'
import { SideNav } from './SideNav'

// jsdom's browser language is English. An anchor stands in for the router's
// link.
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...rest }: { to: string; children?: ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}))

const current = () =>
  within(screen.getByRole('navigation', { name: 'Main navigation' }))
    .getAllByRole('link')
    .filter((link) => link.getAttribute('aria-current') === 'page')
    .map((link) => link.getAttribute('aria-label') ?? link.textContent)

describe('side navigation', () => {
  test("links the five items in the bottom bar's order, and the logo to the flats list", () => {
    render(<SideNav pathname="/" />)
    const links = within(
      screen.getByRole('navigation', { name: 'Main navigation' }),
    ).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/transactions/new',
      '/',
      '/statistics',
      '/year-summary',
      '/account',
    ])
    expect(
      within(screen.getByLabelText('Main navigation')).getAllByRole('link', {
        hidden: true,
      })[0],
    ).toHaveAttribute('href', '/')
  })

  test.each([
    ['/', 'Flats'],
    ['/properties/x/transactions', 'Flats'],
    ['/transactions/new', 'New entry'],
    ['/year-summary', 'Taxes'],
    ['/year-summary/x', 'Taxes'],
    ['/statistics', 'Statistics'],
    ['/account', 'Account'],
  ])('marks the section of %s', (pathname, label) => {
    render(<SideNav pathname={pathname} />)
    expect(current()).toEqual([label])
  })
})
