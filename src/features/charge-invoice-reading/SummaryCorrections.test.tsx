import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { SummaryCorrections } from './SummaryCorrections'
import { invoice } from './test-data'

// jsdom's browser language is English, so the page is in English.
const saveSummaryCorrections = vi.hoisted(() => vi.fn())
vi.mock('./functions', () => ({ saveSummaryCorrections }))

const reading = invoice([], {
  kind: 'other',
  category: 'notice',
  summary: [
    { text: 'Lukitus uusitaan.', status: 'decided', page: 1 },
    { text: 'Kameravalvonta tilataan.', status: 'proposed', page: null },
    { text: 'Pihatalkoot järjestetään.', status: 'info', page: 3 },
  ],
  dates: [
    {
      date: '2026-09-08',
      time: '17:00',
      what: 'Kulkutunnisteiden jako',
      page: 2,
    },
    { date: '2026-09-03', time: null, what: 'Kuntotarkastus', page: null },
  ],
})

function setup() {
  const onSaved = vi.fn(() => Promise.resolve())
  const onClose = vi.fn()
  render(
    <SummaryCorrections
      propertyId="flat"
      documentId="doc"
      documentName="Yhtiökokoustiedote 2026"
      streetAddress="Koivupolku 7 A 4"
      reading={reading}
      version="v1"
      onClose={onClose}
      onSaved={onSaved}
    />,
  )
  return { user: userEvent.setup(), onSaved, onClose }
}

const row = (name: string) => screen.getByRole('region', { name })

beforeEach(() => {
  saveSummaryCorrections.mockReset()
  saveSummaryCorrections.mockResolvedValue({ ok: true })
})

describe("Correcting a paper's summary", () => {
  test('the page shows each point and date with its page and no way to add one', () => {
    setup()

    expect(row('Point 1')).toHaveTextContent('Read on page 1')
    expect(within(row('Point 1')).getByLabelText('Text')).toHaveValue(
      'Lukitus uusitaan.',
    )
    expect(
      within(row('Point 1')).getByRole('button', { name: 'Decided' }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(row('Point 2')).not.toHaveTextContent('Read on page')
    expect(within(row('Date 1')).getByLabelText('Date')).toHaveValue(
      '08/09/2026',
    )
    expect(within(row('Date 1')).getByLabelText('Time (optional)')).toHaveValue(
      '17:00',
    )
    expect(within(row('Date 2')).getByLabelText('Time (optional)')).toHaveValue(
      '',
    )
    expect(screen.queryByRole('button', { name: /^Add/ })).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Remove point 3' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Remove date 2' }),
    ).toBeInTheDocument()
  })

  test('a save sends the changes with the stored places of the items', async () => {
    const { user, onSaved } = setup()

    const text = within(row('Point 1')).getByLabelText('Text')
    await user.clear(text)
    await user.type(text, 'Lukitus uusitaan vuonna 2027.')
    await user.click(
      within(row('Point 1')).getByRole('button', { name: 'Proposed' }),
    )
    await user.click(screen.getByRole('button', { name: 'Remove point 2' }))
    await user.click(screen.getByRole('button', { name: 'Save the summary' }))

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalled()
    })
    expect(saveSummaryCorrections).toHaveBeenCalledWith({
      data: {
        propertyId: 'flat',
        documentId: 'doc',
        version: 'v1',
        points: [
          {
            index: 0,
            text: 'Lukitus uusitaan vuonna 2027.',
            status: 'proposed',
          },
          { index: 2, text: 'Pihatalkoot järjestetään.', status: 'info' },
        ],
        dates: [
          {
            index: 0,
            date: '08/09/2026',
            time: '17:00',
            what: 'Kulkutunnisteiden jako',
          },
          { index: 1, date: '03/09/2026', time: '', what: 'Kuntotarkastus' },
        ],
      },
    })
  })

  test('removing a row moves the focus to the next row’s Remove, and to Save when none is left', async () => {
    const { user } = setup()

    await user.click(screen.getByRole('button', { name: 'Remove point 3' }))
    expect(screen.getByRole('button', { name: 'Remove date 1' })).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Remove date 2' }))
    expect(
      screen.getByRole('button', { name: 'Save the summary' }),
    ).toHaveFocus()
    expect(screen.queryByRole('region', { name: 'Point 3' })).toBeNull()
  })

  test('An empty point is not saved', async () => {
    const { user } = setup()

    await user.clear(within(row('Point 1')).getByLabelText('Text'))
    await user.click(screen.getByRole('button', { name: 'Save the summary' }))

    expect(await screen.findByText("Enter the point's text.")).toBeVisible()
    expect(saveSummaryCorrections).not.toHaveBeenCalled()
  })

  test('a day or a time that is not one is told under its field', async () => {
    const { user } = setup()

    const day = within(row('Date 2')).getByLabelText('Date')
    await user.clear(day)
    await user.type(day, '31.9.2026')
    const time = within(row('Date 1')).getByLabelText('Time (optional)')
    await user.clear(time)
    await user.type(time, '25.00')
    await user.click(screen.getByRole('button', { name: 'Save the summary' }))

    expect(
      await screen.findByText(
        'Enter the time as 17:00 or leave the field empty.',
      ),
    ).toBeVisible()
    expect(
      screen.getByText('Enter the date as dd/mm/yyyy, for example 12/06/2022.'),
    ).toBeVisible()
    expect(saveSummaryCorrections).not.toHaveBeenCalled()
  })

  test('a refusal from the server is shown and the page stays', async () => {
    saveSummaryCorrections.mockResolvedValue({
      ok: false,
      reason: 'paper_changed',
    })
    const { user, onSaved } = setup()

    await user.click(screen.getByRole('button', { name: 'Save the summary' }))

    expect(await screen.findByText('The details have changed')).toBeVisible()
    expect(onSaved).not.toHaveBeenCalled()
  })

  test('Removing everything saves empty lists', async () => {
    const { user, onSaved } = setup()

    for (const name of [
      'Remove point 1',
      'Remove point 1',
      'Remove point 1',
      'Remove date 1',
      'Remove date 1',
    ]) {
      await user.click(screen.getByRole('button', { name }))
    }
    await user.click(screen.getByRole('button', { name: 'Save the summary' }))

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalled()
    })
    expect(saveSummaryCorrections).toHaveBeenCalledWith({
      data: expect.objectContaining({ points: [], dates: [] }) as unknown,
    })
  })
})
