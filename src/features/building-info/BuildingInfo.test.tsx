import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { BuildingInfo } from './BuildingInfo'
import type {
  BuildingContact,
  BuildingNotes,
} from './building-info.repository.server'

// jsdom's browser language is English, so the card is in English.
const contact = (over: Partial<BuildingContact>): BuildingContact => ({
  id: 'c1',
  kind: 'maintenance',
  name: null,
  phone: null,
  onCallPhone: null,
  email: null,
  websiteUrl: null,
  faultReportUrl: null,
  createdAt: new Date(0),
  ...over,
})

const noNotes: BuildingNotes = {
  sauna: null,
  laundry: null,
  waste: null,
  parking: null,
  other: null,
}

async function show(contacts: BuildingContact[], notes: BuildingNotes | null) {
  const root = createRootRoute()
  const route = createRoute({
    getParentRoute: () => root,
    path: '/',
    component: () => (
      <BuildingInfo propertyId="flat" contacts={contacts} notes={notes} />
    ),
  })
  const router = createRouter({
    routeTree: root.addChildren([route]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  render(<RouterProvider router={router} />)
  await screen.findByRole('heading', { name: 'Building info' })
}

describe('The building info on the flat details page', () => {
  test('Calling the on-call number', async () => {
    await show(
      [
        contact({
          name: 'Tampereen Talohuolto',
          phone: '03 123 4567',
          onCallPhone: '0400 123 456',
        }),
      ],
      null,
    )
    const onCall = screen.getByRole('link', { name: '0400 123 456' })
    const phone = screen.getByRole('link', { name: '03 123 4567' })
    expect(onCall).toHaveAttribute('href', 'tel:0400123456')
    expect(phone).toHaveAttribute('href', 'tel:031234567')
    expect(screen.getByText('On call')).toBeInTheDocument()
    // The on-call number comes first.
    expect(
      onCall.compareDocumentPosition(phone) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  test('The links of a property manager', async () => {
    await show(
      [
        contact({
          kind: 'property_manager',
          name: 'Isännöinti Virtanen',
          email: 'maija@isannointi.example.fi',
          websiteUrl: 'https://portaali.example.fi/asukas',
          faultReportUrl: 'https://viat.example.fi/uusi',
        }),
      ],
      null,
    )
    expect(
      screen.getByRole('link', { name: 'maija@isannointi.example.fi' }),
    ).toHaveAttribute('href', 'mailto:maija@isannointi.example.fi')
    for (const [name, href] of [
      ['Website portaali.example.fi', 'https://portaali.example.fi/asukas'],
      ['Fault report viat.example.fi', 'https://viat.example.fi/uusi'],
    ] as const) {
      const link = screen.getByRole('link', { name })
      expect(link).toHaveAttribute('href', href)
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    }
  })

  test('A stored link that fails the check is left out', async () => {
    await show(
      [
        contact({
          name: 'Huolto',
          phone: '112',
          websiteUrl: 'javascript:alert(1)',
          faultReportUrl: 'ftp://example.fi',
        }),
      ],
      null,
    )
    expect(screen.queryByText(/Website/)).toBeNull()
    expect(screen.queryByText(/Fault report/)).toBeNull()
    expect(document.querySelector('a[href^="javascript"]')).toBeNull()
  })

  test('A contact without a name', async () => {
    await show([contact({ onCallPhone: '0400 123 456' })], null)
    // The kind stands in the name's place, once.
    expect(screen.getAllByText('Maintenance company')).toHaveLength(1)
    expect(
      screen.getByRole('link', { name: 'Edit contact Maintenance company' }),
    ).toBeInTheDocument()
  })

  test('A text is shown as plain text', async () => {
    await show([contact({ name: '<b>Lihavoitu</b>', phone: '112' })], {
      ...noNotes,
      sauna: '<img src=x onerror=alert(1)>\nToinen rivi',
    })
    expect(screen.getByText('<b>Lihavoitu</b>')).toBeInTheDocument()
    expect(document.querySelector('img')).toBeNull()
    expect(document.querySelector('b')).toBeNull()
  })

  test('Writing notes: the card shows only the notes that have a text', async () => {
    await show([], {
      ...noNotes,
      sauna: 'Vuoro lauantaisin',
      parking: 'Paikka 14',
    })
    expect(screen.getByText('Sauna')).toBeInTheDocument()
    expect(screen.getByText('Parking')).toBeInTheDocument()
    expect(screen.queryByText('Laundry room')).toBeNull()
    expect(screen.queryByText('Waste')).toBeNull()
    expect(screen.getByRole('link', { name: 'Edit notes' })).toBeInTheDocument()
  })

  test('A flat without building info', async () => {
    await show([], null)
    expect(
      screen.getByText(/Keep the maintenance company's on-call number/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Add contact' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Add notes' })).toBeInTheDocument()
  })
})
