import { ThemeProvider } from '@mui/material/styles'
import { render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { themeFor } from '#/theme/theme'
import { Page } from './Page'

describe('Page', () => {
  test('renders its children', () => {
    render(
      <ThemeProvider theme={themeFor('en')}>
        <Page width="form">
          <p>Content</p>
        </Page>
      </ThemeProvider>,
    )
    expect(screen.getByText('Content')).toBeInTheDocument()
  })

  test.each([
    ['form', 560],
    ['page', 720],
    ['list', 1040],
  ] as const)('limits a %s page to %i px', (width, px) => {
    const { container } = render(
      <ThemeProvider theme={themeFor('en')}>
        <Page width={width} />
      </ThemeProvider>,
    )
    const root = container.firstElementChild
    if (!root) {
      throw new Error('nothing rendered')
    }
    const style = getComputedStyle(root)
    expect(style.maxWidth).toBe(`${px.toString()}px`)
  })

  test('limits a wide page to a page column below lg and to 1600 px from lg', () => {
    const { container } = render(
      <ThemeProvider theme={themeFor('en')}>
        <Page width="wide" />
      </ThemeProvider>,
    )
    const root = container.firstElementChild
    if (!root) {
      throw new Error('nothing rendered')
    }
    expect(getComputedStyle(root).maxWidth).toBe('720px')
    const css = Array.from(document.querySelectorAll('style'))
      .map((style) => style.textContent)
      .join('')
    expect(css).toMatch(/min-width:\s*1200px\)\s*\{[^}]*max-width:\s*1600px/)
  })
})
