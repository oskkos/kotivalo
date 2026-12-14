import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { InstallInstructionsDialog } from './InstallInstructionsDialog'

function Opened(props: { inAppBrowser?: boolean }) {
  const [open, setOpen] = useState(true)
  return (
    <>
      <p>Page</p>
      <InstallInstructionsDialog
        open={open}
        onClose={() => {
          setOpen(false)
        }}
        inAppBrowser={props.inAppBrowser ?? false}
      />
    </>
  )
}

describe('Install instructions for iPhone and iPad', () => {
  it('The instructions in Safari', () => {
    render(<Opened />)
    const dialog = screen.getByRole('dialog', {
      name: 'Install Kotivalo on an iPhone or iPad',
    })
    const steps = within(dialog).getAllByRole('listitem')
    expect(steps.map((step) => step.textContent)).toEqual([
      'In Safari, tap ⋯ and then Share. If the Share button is in the toolbar, tap it.',
      'Choose Add to Home Screen, then tap Add.',
      'Open Kotivalo from your Home Screen.',
    ])
    expect(dialog).toHaveTextContent('sign in there once more')
    expect(dialog).not.toHaveTextContent('Open in Safari')
    expect(
      within(dialog).getByRole('link', {
        name: /Install Kotivalo on your phone/,
      }),
    ).toHaveAttribute('href', 'https://ohje.kotivalo.app/en/asenna-kotivalo/')
  })

  it('The instructions in an in-app browser', () => {
    render(<Opened inAppBrowser />)
    const dialog = screen.getByRole('dialog')
    const text = dialog.textContent
    expect(text.indexOf('Open in Safari')).toBeGreaterThan(-1)
    // First open Safari, then the steps.
    expect(text.indexOf('Open in Safari')).toBeLessThan(
      text.indexOf('Share button'),
    )
  })

  it('Closing the instructions', async () => {
    render(<Opened />)
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
    expect(screen.getByText('Page')).toBeVisible()
  })
})
