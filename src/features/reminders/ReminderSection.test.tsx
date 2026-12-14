import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import {
  currentSubscription,
  pushSupport,
  subscribe,
  unsubscribe,
} from '#/lib/push'
import {
  getPushDevice,
  removePushSubscription,
  savePushSubscription,
  setReminderEmails,
} from './functions'
import { setChangeNotifications } from '#/features/change-notifications/functions'
import { ReminderSection } from './ReminderSection'

// jsdom's browser language is English.
vi.mock('#/lib/client-log', () => ({ clientLog: { error: vi.fn() } }))
vi.mock('./functions', () => ({
  setReminderEmails: vi.fn(),
  getPushDevice: vi.fn(),
  savePushSubscription: vi.fn(),
  removePushSubscription: vi.fn(),
}))
vi.mock('#/features/change-notifications/functions', () => ({
  setChangeNotifications: vi.fn(),
}))
const device = vi.hoisted(() => ({ platform: 'computer' }))
vi.mock('#/lib/install', () => ({
  useInstall: () => ({
    installed: false,
    platform: device.platform,
    inAppBrowser: false,
    canPrompt: false,
  }),
}))
vi.mock('#/lib/push', () => ({
  pushSupport: vi.fn(),
  currentSubscription: vi.fn(),
  subscribe: vi.fn(),
  unsubscribe: vi.fn(),
}))
const save = vi.mocked(setReminderEmails)

const phone = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/phone',
  keys: { p256dh: 'k', auth: 'a' },
}

/** The browser's answers: what it supports and its current subscription. */
function browser(
  support: 'unsupported' | 'denied' | 'available',
  options: { subscribed?: boolean; stored?: boolean } = {},
) {
  vi.mocked(pushSupport).mockResolvedValue(support)
  vi.mocked(currentSubscription).mockResolvedValue(
    options.subscribed ? phone : undefined,
  )
  vi.mocked(getPushDevice).mockResolvedValue({ on: options.stored ?? false })
  vi.mocked(unsubscribe).mockResolvedValue()
}

afterEach(() => {
  vi.clearAllMocks()
  device.platform = 'computer'
})

const reminderSwitch = () =>
  screen.getByRole('switch', { name: /Reminders by email/ })
const changeSwitch = () =>
  screen.getByRole('switch', {
    name: /Notify me when someone else changes a flat's details/,
  })
const deviceSwitch = () =>
  screen.getByRole('switch', { name: /^Notifications on this device/ })

const section = (
  props: { reminderEmails?: boolean; changeNotifications?: boolean } = {},
) => (
  <ReminderSection
    reminderEmails={props.reminderEmails ?? true}
    changeNotifications={props.changeNotifications ?? true}
    hasCoveredFlat
    pushPublicKey="public-key"
  />
)

describe('Turning email reminders on and off', () => {
  test('Reminders are on for a new account', () => {
    render(
      <ReminderSection
        reminderEmails
        changeNotifications
        hasCoveredFlat
        pushPublicKey="key"
      />,
    )

    expect(screen.getByRole('heading', { name: 'Notifications' })).toBeVisible()
    expect(reminderSwitch()).toBeChecked()
  })

  test('Turning reminders off', async () => {
    save.mockResolvedValue({ ok: true, changed: true })
    const user = userEvent.setup()
    render(
      <ReminderSection
        reminderEmails
        changeNotifications
        hasCoveredFlat
        pushPublicKey="key"
      />,
    )

    await user.click(reminderSwitch())

    expect(save).toHaveBeenCalledWith({ data: { on: false } })
    expect(reminderSwitch()).not.toBeChecked()
  })

  test('Without a covered flat the section says reminders come with Plus', () => {
    render(
      <ReminderSection
        reminderEmails
        changeNotifications
        hasCoveredFlat={false}
        pushPublicKey="key"
      />,
    )

    const note = screen.getByText(
      /Reminders and change notifications come with Kotivalo Plus/,
    )
    expect(note).toBeVisible()
    expect(note.previousElementSibling?.querySelector('svg')).not.toBeNull()
    // The switch still works.
    expect(reminderSwitch()).toBeEnabled()
  })

  test('a covered flat has no Plus note', () => {
    render(
      <ReminderSection
        reminderEmails
        changeNotifications
        hasCoveredFlat
        pushPublicKey="key"
      />,
    )

    expect(
      screen.queryByText(
        /Reminders and change notifications come with Kotivalo Plus/,
      ),
    ).toBeNull()
  })

  test('turning them on again is stored', async () => {
    save.mockResolvedValue({ ok: true, changed: true })
    const user = userEvent.setup()
    render(
      <ReminderSection
        reminderEmails={false}
        changeNotifications
        hasCoveredFlat
        pushPublicKey="key"
      />,
    )

    await user.click(reminderSwitch())

    expect(save).toHaveBeenCalledWith({ data: { on: true } })
    expect(reminderSwitch()).toBeChecked()
  })

  test('a failed save keeps the switch and shows an alert', async () => {
    save.mockRejectedValue(new Error('offline'))
    const user = userEvent.setup()
    render(
      <ReminderSection
        reminderEmails
        changeNotifications
        hasCoveredFlat
        pushPublicKey="key"
      />,
    )

    await user.click(reminderSwitch())

    expect(reminderSwitch()).toBeChecked()
    expect(screen.getByRole('alert')).toBeVisible()
  })
})

describe('Turning push reminders on for a device', () => {
  test('the switch is off and disabled until the browser answers', () => {
    vi.mocked(pushSupport).mockReturnValue(new Promise(() => undefined))

    render(section())

    expect(deviceSwitch()).not.toBeChecked()
    expect(deviceSwitch()).toBeDisabled()
  })

  test('a browser subscribed for this account shows on', async () => {
    browser('available', { subscribed: true, stored: true })

    render(section())

    await waitFor(() => {
      expect(deviceSwitch()).toBeChecked()
    })
    expect(getPushDevice).toHaveBeenCalledWith({
      data: { endpoint: phone.endpoint },
    })
  })

  test('Another device shows its own state', async () => {
    browser('available', { subscribed: true, stored: false })

    render(section())

    await waitFor(() => {
      expect(deviceSwitch()).toBeEnabled()
    })
    expect(deviceSwitch()).not.toBeChecked()
  })

  test('Nothing is asked on page load', async () => {
    browser('available')

    render(section())

    await waitFor(() => {
      expect(deviceSwitch()).toBeEnabled()
    })
    expect(subscribe).not.toHaveBeenCalled()
  })

  test('Turning push reminders on', async () => {
    browser('available')
    vi.mocked(subscribe).mockResolvedValue(phone)
    vi.mocked(savePushSubscription).mockResolvedValue({ ok: true })
    const user = userEvent.setup()
    render(section())
    await waitFor(() => {
      expect(deviceSwitch()).toBeEnabled()
    })

    await user.click(deviceSwitch())

    expect(subscribe).toHaveBeenCalledWith('public-key')
    expect(savePushSubscription).toHaveBeenCalledWith({ data: phone })
    expect(deviceSwitch()).toBeChecked()
  })

  test('Turning push reminders off', async () => {
    browser('available', { subscribed: true, stored: true })
    vi.mocked(removePushSubscription).mockResolvedValue({ ok: true })
    const user = userEvent.setup()
    render(section())
    await waitFor(() => {
      expect(deviceSwitch()).toBeChecked()
    })

    await user.click(deviceSwitch())

    expect(removePushSubscription).toHaveBeenCalledWith({
      data: { endpoint: phone.endpoint },
    })
    expect(unsubscribe).toHaveBeenCalled()
    expect(deviceSwitch()).not.toBeChecked()
  })

  test('a refused save leaves the browser unsubscribed and says why', async () => {
    browser('available')
    vi.mocked(subscribe).mockResolvedValue(phone)
    vi.mocked(savePushSubscription).mockResolvedValue({
      ok: false,
      reason: 'push_service_unknown',
    })
    const user = userEvent.setup()
    render(section())
    await waitFor(() => {
      expect(deviceSwitch()).toBeEnabled()
    })

    await user.click(deviceSwitch())

    expect(unsubscribe).toHaveBeenCalled()
    expect(deviceSwitch()).not.toBeChecked()
    expect(screen.getByRole('alert')).toHaveTextContent(/push service/)
  })
})

describe("A browser that can't receive push reminders", () => {
  test('A browser without push', async () => {
    browser('unsupported')

    render(section())

    expect(
      await screen.findByText(/can't show notifications.*Home Screen/),
    ).toBeVisible()
    expect(deviceSwitch()).toBeDisabled()
    expect(reminderSwitch()).toBeEnabled()
  })

  test('The note links to the install instructions on an iPhone', async () => {
    browser('unsupported')
    device.platform = 'ios'
    const user = userEvent.setup()
    render(section())

    await user.click(
      await screen.findByRole('button', { name: 'How to install Kotivalo' }),
    )
    expect(
      screen.getByRole('dialog', {
        name: 'Install Kotivalo on an iPhone or iPad',
      }),
    ).toBeVisible()
  })

  test('No install link in the note on a computer', async () => {
    browser('unsupported')
    render(section())

    expect(await screen.findByText(/can't show notifications/)).toBeVisible()
    expect(
      screen.queryByRole('button', { name: 'How to install Kotivalo' }),
    ).not.toBeInTheDocument()
  })

  test('Notifications denied', async () => {
    browser('denied')

    render(section())

    expect(await screen.findByText(/Notifications are blocked/)).toBeVisible()
    expect(deviceSwitch()).toBeDisabled()
    expect(deviceSwitch()).not.toBeChecked()
  })

  test('Denying the permission when asked', async () => {
    browser('available')
    vi.mocked(subscribe).mockResolvedValue('denied')
    const user = userEvent.setup()
    render(section())
    await waitFor(() => {
      expect(deviceSwitch()).toBeEnabled()
    })

    await user.click(deviceSwitch())

    expect(savePushSubscription).not.toHaveBeenCalled()
    expect(deviceSwitch()).not.toBeChecked()
    expect(screen.getByText(/Notifications are blocked/)).toBeVisible()
  })
})

describe('Turning change notifications on and off', () => {
  test('Change notifications are on for a new account', () => {
    browser('available')
    render(section())

    expect(changeSwitch()).toBeChecked()
    expect(changeSwitch()).toHaveAccessibleDescription(
      /Notifications on this device.*who changed what.*no amounts/,
    )
  })

  test('the switch sits between the email switch and the device switch', () => {
    browser('available')
    render(section())

    expect(screen.getAllByRole('switch')).toEqual([
      reminderSwitch(),
      changeSwitch(),
      deviceSwitch(),
    ])
  })

  test('Turning change notifications off', async () => {
    browser('available')
    vi.mocked(setChangeNotifications).mockResolvedValue({
      ok: true,
      changed: true,
    })
    const user = userEvent.setup()
    render(section())

    await user.click(changeSwitch())

    expect(setChangeNotifications).toHaveBeenCalledWith({ data: { on: false } })
    expect(changeSwitch()).not.toBeChecked()
    expect(save).not.toHaveBeenCalled()
  })

  test('shows the stored state', () => {
    browser('available')
    render(section({ changeNotifications: false }))

    expect(changeSwitch()).not.toBeChecked()
  })

  test('a failed save keeps the switch and shows an alert', async () => {
    browser('available')
    vi.mocked(setChangeNotifications).mockRejectedValue(new Error('offline'))
    const user = userEvent.setup()
    render(section())

    await user.click(changeSwitch())

    expect(changeSwitch()).toBeChecked()
    expect(screen.getByRole('alert')).toBeVisible()
  })

  test('without a covered flat it still works, and the Plus note covers it', () => {
    browser('available')
    render(
      <ReminderSection
        reminderEmails
        changeNotifications
        hasCoveredFlat={false}
        pushPublicKey="key"
      />,
    )

    expect(changeSwitch()).toBeEnabled()
    expect(
      screen.getByText(
        /Reminders and change notifications come with Kotivalo Plus/,
      ),
    ).toBeVisible()
  })
})
