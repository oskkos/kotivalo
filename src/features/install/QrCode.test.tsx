import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { QrCode, qrPath } from './QrCode'

afterEach(() => {
  window.history.replaceState(null, '', '/')
})

describe('Continuing on the phone with a QR code', () => {
  it('The QR code holds only the address', () => {
    // A signed-in page with a query: neither the path nor the query go in.
    window.history.replaceState(null, '', '/account?code=123456')
    const { container } = render(<QrCode />)
    const drawn = container.querySelector('path')?.getAttribute('d')
    expect(drawn).toBe(qrPath(`${window.location.origin}/`).d)
    expect(drawn).not.toBe(qrPath(window.location.href).d)
  })

  it('The QR code has a name', () => {
    render(<QrCode />)
    expect(
      screen.getByRole('img', {
        name: 'QR code that opens Kotivalo on your phone',
      }),
    ).toBeInTheDocument()
  })
})
