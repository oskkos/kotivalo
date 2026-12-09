import { render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { PlusLine, PlusMark } from './PlusMark'

describe('The Plus mark in the app', () => {
  test('The mark is named where it stands alone', () => {
    render(<PlusMark label="Kotivalo Plus" />)

    expect(screen.getByRole('img', { name: 'Kotivalo Plus' })).toBeVisible()
  })

  test('The mark is hidden where the word Plus is beside it', () => {
    const { container } = render(<PlusMark />)

    expect(screen.queryByRole('img')).toBeNull()
    expect(container.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    )
  })

  test('A small mark has the heavier drawing', () => {
    const { container, rerender } = render(<PlusMark size={16} />)
    expect(container.querySelector('circle')).toHaveAttribute('r', '22')
    expect(container.querySelector('path')).toHaveAttribute('stroke-width', '8')

    rerender(<PlusMark size={32} />)
    expect(container.querySelector('circle')).toHaveAttribute('r', '20')
    expect(container.querySelector('path')).toHaveAttribute('stroke-width', '6')
  })

  test('The roof is light on the plum header card', () => {
    const { container, rerender } = render(<PlusMark />)
    const roof = () => container.querySelector('path')?.style.stroke
    expect(roof()).toContain('text-primary')

    rerender(<PlusMark surface="hero" />)
    expect(roof()).toContain('hero-contrastText')
  })

  test('A line shows the mark before its text', () => {
    const { container } = render(
      <PlusLine>Kotivalo Plus has no limit.</PlusLine>,
    )

    expect(container).toHaveTextContent('Kotivalo Plus has no limit.')
    expect(container.querySelector('svg')).toHaveAttribute('width', '20')
    expect(screen.queryByRole('img')).toBeNull()
  })
})
