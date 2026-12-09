import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { setReminderEmails } from './functions'
import { ReminderSection } from './ReminderSection'

// jsdom's browser language is English.
vi.mock('#/lib/client-log', () => ({ clientLog: { error: vi.fn() } }))
vi.mock('./functions', () => ({ setReminderEmails: vi.fn() }))
const save = vi.mocked(setReminderEmails)

afterEach(() => {
  vi.clearAllMocks()
})

const reminderSwitch = () =>
  screen.getByRole('switch', { name: /Reminders by email/ })

describe('Turning email reminders on and off', () => {
  test('Reminders are on for a new account', () => {
    render(<ReminderSection reminderEmails hasCoveredFlat />)

    expect(screen.getByRole('heading', { name: 'Notifications' })).toBeVisible()
    expect(reminderSwitch()).toBeChecked()
  })

  test('Turning reminders off', async () => {
    save.mockResolvedValue({ ok: true, changed: true })
    const user = userEvent.setup()
    render(<ReminderSection reminderEmails hasCoveredFlat />)

    await user.click(reminderSwitch())

    expect(save).toHaveBeenCalledWith({ data: { on: false } })
    expect(reminderSwitch()).not.toBeChecked()
  })

  test('Without a covered flat the section says reminders come with Plus', () => {
    render(<ReminderSection reminderEmails hasCoveredFlat={false} />)

    const note = screen.getByText(/Reminders come with Kotivalo Plus/)
    expect(note).toBeVisible()
    expect(note.previousElementSibling?.querySelector('svg')).not.toBeNull()
    // The switch still works.
    expect(reminderSwitch()).toBeEnabled()
  })

  test('a covered flat has no Plus note', () => {
    render(<ReminderSection reminderEmails hasCoveredFlat />)

    expect(screen.queryByText(/Reminders come with Kotivalo Plus/)).toBeNull()
  })

  test('turning them on again is stored', async () => {
    save.mockResolvedValue({ ok: true, changed: true })
    const user = userEvent.setup()
    render(<ReminderSection reminderEmails={false} hasCoveredFlat />)

    await user.click(reminderSwitch())

    expect(save).toHaveBeenCalledWith({ data: { on: true } })
    expect(reminderSwitch()).toBeChecked()
  })

  test('a failed save keeps the switch and shows an alert', async () => {
    save.mockRejectedValue(new Error('offline'))
    const user = userEvent.setup()
    render(<ReminderSection reminderEmails hasCoveredFlat />)

    await user.click(reminderSwitch())

    expect(reminderSwitch()).toBeChecked()
    expect(screen.getByRole('alert')).toBeVisible()
  })
})
