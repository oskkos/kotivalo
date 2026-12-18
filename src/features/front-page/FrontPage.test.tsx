import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { overwriteGetLocale } from '#/paraglide/runtime.js'
import { FrontPage } from './FrontPage'

// Links need a router; an anchor is enough here.
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...rest }: { to: string; children?: ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}))

afterEach(() => {
  overwriteGetLocale(() => 'en')
})

describe('The public front page', () => {
  test('The sections and links in Finnish', () => {
    overwriteGetLocale(() => 'fi')
    render(<FrontPage />)

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Vuokra-asunnon luvut valmiina/,
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('Valoa vuokranantajan arkeen')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Kirjaudu sisään' }),
    ).toHaveAttribute('href', '/sign-in')
    expect(
      screen.getByRole('link', { name: 'Lue käyttöohje' }),
    ).toHaveAttribute('href', 'https://ohje.kotivalo.app/')
    expect(
      screen.getByRole('link', { name: 'Lue Kotivalo Plussasta' }),
    ).toHaveAttribute('href', 'https://ohje.kotivalo.app/kotivalo-plus/')
    for (const name of [
      'Kenelle Kotivalo on',
      'Määräajat ja myöhästynyt vuokra muistissa',
      'Yhteisomistajat näkevät muutokset',
      'Suomeksi, ruotsiksi ja englanniksi',
      'Mitä Kotivalo tekee',
      'Tulossa',
      'Ilmaisversio ja Kotivalo Plus',
    ]) {
      expect(
        screen.getByRole('heading', { level: 2, name }),
      ).toBeInTheDocument()
    }
    expect(
      screen.getByRole('link', { name: 'Tietosuojaseloste' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Käyttöehdot' }),
    ).toBeInTheDocument()
  })

  test('The guide links in Swedish', () => {
    overwriteGetLocale(() => 'sv')
    render(<FrontPage />)

    expect(
      screen.getByRole('link', { name: 'Läs bruksanvisningen' }),
    ).toHaveAttribute('href', 'https://ohje.kotivalo.app/sv/')
    expect(
      screen.getByRole('link', { name: 'Läs om Kotivalo Plus' }),
    ).toHaveAttribute('href', 'https://ohje.kotivalo.app/sv/kotivalo-plus/')
  })

  test("The screenshots' alternative texts", () => {
    overwriteGetLocale(() => 'en')
    render(<FrontPage />)

    const images = screen.getAllByRole('img')
    expect(images.map((image) => image.getAttribute('src'))).toEqual([
      '/screenshots/flats-list.png',
      '/screenshots/flat-details.png',
      '/screenshots/year-summary.png',
    ])
    for (const image of images) {
      expect(image.getAttribute('alt')).not.toBe('')
    }
    expect(
      screen.getByRole('img', { name: /The flats list with the flats/ }),
    ).toBeInTheDocument()
  })
})
