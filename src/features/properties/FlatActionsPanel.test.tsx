import { fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import type { FlatDetails } from './details.server'
import { FlatActionsUnderMenu } from './FlatActionsPanel'
import { restoreProperty } from './functions'

// jsdom's browser language is English. Links render as plain anchors; the
// router isn't under test here.
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
  useRouter: () => ({ navigate: vi.fn(), invalidate: vi.fn() }),
  createLink:
    () =>
    ({ children, to }: { children: ReactNode; to: string }) => (
      <a href={to}>{children}</a>
    ),
}))
vi.mock('./functions', () => ({
  restoreProperty: vi.fn(() => Promise.resolve({ ok: true })),
  archiveProperty: vi.fn(),
  getPropertyDeletion: vi.fn(),
  deleteProperty: vi.fn(),
}))

const archived: FlatDetails = {
  role: 'owner',
  archivedOn: '2026-11-25',
  property: {
    id: 'flat',
    streetAddress: 'Kuusikuja 3 B 12',
    postcode: '33100',
    city: 'Tampere',
    roomCount: 2,
    floorArea: 485,
  },
  owners: [{ name: 'Annika', share: 10000, isYou: true }],
  today: '2026-11-26',
  tenancies: [],
  usageCharges: [],
  amounts: { maintenance_charge: [] },
  financingCharges: [],
  treatments: [],
  exceptions: {},
  capitalised: 0,
  documents: { latest: [], count: 0 },
  building: { contacts: [], notes: null },
  changes: { covered: true, latest: [] },
  payments: [],
  latestEntries: [],
  plan: { standing: 'active', canRecord: true, choices: [] },
}

const actions = () => screen.getByRole('region', { name: 'Actions' })
const restore = () => {
  fireEvent.click(
    within(actions()).getByRole('button', { name: 'Restore to your list' }),
  )
}

describe('Restoring from the actions under the menu', () => {
  // jsdom has no scrollIntoView.
  const scrollIntoView = vi.fn()

  afterEach(() => {
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
    scrollIntoView.mockClear()
  })

  test('a refused restore is shown above the actions and brought into view', async () => {
    Element.prototype.scrollIntoView = scrollIntoView
    vi.mocked(restoreProperty).mockResolvedValue({
      ok: false,
      reason: 'free_flat_limit',
    })
    const onChanged = vi.fn(() => Promise.resolve())
    render(<FlatActionsUnderMenu view={archived} onChanged={onChanged} />)

    restore()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('The free version covers one flat')
    expect(
      alert.compareDocumentPosition(actions()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(scrollIntoView).toHaveBeenCalledTimes(1)
    expect(onChanged).not.toHaveBeenCalled()

    // Refused again: brought into view again.
    restore()
    await vi.waitFor(() => {
      expect(scrollIntoView).toHaveBeenCalledTimes(2)
    })
  })

  test('a failed restore is shown', async () => {
    vi.mocked(restoreProperty).mockRejectedValueOnce(new Error('boom'))
    render(
      <FlatActionsUnderMenu
        view={archived}
        onChanged={() => Promise.resolve()}
      />,
    )

    restore()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong',
    )
  })

  test('the alert goes once the flat is restored from elsewhere', async () => {
    vi.mocked(restoreProperty).mockRejectedValueOnce(new Error('boom'))
    const onChanged = () => Promise.resolve()
    const { rerender } = render(
      <FlatActionsUnderMenu view={archived} onChanged={onChanged} />,
    )
    restore()
    await screen.findByRole('alert')

    rerender(
      <FlatActionsUnderMenu
        view={{ ...archived, archivedOn: null }}
        onChanged={onChanged}
      />,
    )
    expect(screen.queryByRole('alert')).toBeNull()
  })

  test('a restored flat is reloaded, with no alert', async () => {
    vi.mocked(restoreProperty).mockResolvedValue({ ok: true })
    const onChanged = vi.fn(() => Promise.resolve())
    render(<FlatActionsUnderMenu view={archived} onChanged={onChanged} />)

    restore()

    await vi.waitFor(() => {
      expect(onChanged).toHaveBeenCalledTimes(1)
    })
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
