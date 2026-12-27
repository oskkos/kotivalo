import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { NotesForm } from './NotesForm'

// jsdom's browser language is English, so the form is in English.
const saveBuildingNotes = vi.hoisted(() => vi.fn())
vi.mock('./functions', () => ({ saveBuildingNotes }))

function setup(notes = null) {
  const onDone = vi.fn()
  render(
    <NotesForm
      propertyId="flat"
      notes={notes}
      onClose={vi.fn()}
      onDone={onDone}
    />,
  )
  return { user: userEvent.setup(), onDone }
}

beforeEach(() => {
  saveBuildingNotes.mockReset()
})

describe('Notes about the building', () => {
  test('The form warns about door codes', () => {
    setup()
    expect(
      screen.getByText(
        "Everyone with access to the flat sees the notes. Don't write door codes in them.",
      ),
    ).toBeInTheDocument()
  })

  test('A note that is too long is not saved', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('textbox', { name: 'Waste' }))
    await user.paste('x'.repeat(501))
    await user.click(screen.getByRole('button', { name: 'Save notes' }))

    expect(
      await screen.findByText(
        'The text is too long. Use at most 500 characters.',
      ),
    ).toBeInTheDocument()
    expect(saveBuildingNotes).not.toHaveBeenCalled()
  })

  test('Writing notes', async () => {
    saveBuildingNotes.mockResolvedValue({ ok: true })
    const { user, onDone } = setup()
    await user.type(
      screen.getByRole('textbox', { name: 'Sauna' }),
      'Vuoro lauantaisin klo 18',
    )
    await user.click(screen.getByRole('button', { name: 'Save notes' }))

    await waitFor(() => {
      expect(onDone).toHaveBeenCalled()
    })
    expect(saveBuildingNotes.mock.calls).toEqual([
      [
        {
          data: {
            propertyId: 'flat',
            sauna: 'Vuoro lauantaisin klo 18',
            laundry: '',
            waste: '',
            parking: '',
            other: '',
          },
        },
      ],
    ])
  })
})
