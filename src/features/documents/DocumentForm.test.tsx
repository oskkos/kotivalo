import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { DocumentDetails } from './document.repository.server'
import { DocumentForm } from './DocumentForm'
import { handOver, takeHandedOver } from './handoff'

// jsdom's browser language is English, so the form is in English. jsdom has
// no image decoding, so the file is a PDF, which is sent as it is.
const addDocument = vi.hoisted(() => vi.fn())
const updateDocument = vi.hoisted(() => vi.fn())
vi.mock('./functions', () => ({ addDocument, updateDocument }))
const setReceiptReading = vi.hoisted(() => vi.fn())
vi.mock('#/features/receipt-reading/functions', () => ({ setReceiptReading }))

const tenancies = [
  {
    id: 't1',
    tenantName: 'Aino Koski',
    validFrom: '2025-03-01',
    validTo: null,
  },
  {
    id: 't0',
    tenantName: 'Pekka Virtanen',
    validFrom: '2023-06-01',
    validTo: '2025-02-28',
  },
]

function setup(
  editing?: DocumentDetails,
  defaults: {
    defaultKind?: 'lease'
    defaultTenancyId?: string
    chargeReading?: { offered: boolean; on: boolean }
  } = {},
) {
  const onSaved = vi.fn(() => Promise.resolve())
  const { unmount } = render(
    <DocumentForm
      propertyId="flat"
      streetAddress="Kuusikuja 3 B 12"
      tenancies={tenancies}
      today="2026-11-25"
      editing={editing}
      {...defaults}
      onClose={vi.fn()}
      onSaved={onSaved}
    />,
  )
  return { user: userEvent.setup(), onSaved, unmount }
}

const pdf = (name: string) =>
  new File([new Uint8Array(100)], name, { type: 'application/pdf' })

beforeEach(() => {
  addDocument.mockReset()
  updateDocument.mockReset()
  setReceiptReading.mockReset()
  setReceiptReading.mockResolvedValue({ ok: true })
})

describe('Adding a document', () => {
  test('The name is suggested from the file', async () => {
    const { user } = setup()
    await user.upload(
      screen.getByLabelText('Take a photo or choose a file'),
      pdf('Vastikkeet 2026.pdf'),
    )
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue(
      'Vastikkeet 2026',
    )
    expect(screen.getByRole('button', { name: 'Other' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('textbox', { name: 'Document date' })).toHaveValue(
      '25/11/2026',
    )
  })

  test('a typed name is kept when another file is chosen', async () => {
    const { user } = setup()
    const input = screen.getByLabelText('Take a photo or choose a file')
    await user.upload(input, pdf('eka.pdf'))
    await user.clear(screen.getByRole('textbox', { name: 'Name' }))
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Oma nimi')
    await user.click(
      screen.getByRole('button', { name: 'Remove the chosen file' }),
    )
    await user.upload(
      screen.getByLabelText('Take a photo or choose a file'),
      pdf('toka.pdf'),
    )
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue(
      'Oma nimi',
    )
  })

  test('A document needs a name', async () => {
    const { user } = setup()
    await user.upload(
      screen.getByLabelText('Take a photo or choose a file'),
      pdf('a.pdf'),
    )
    await user.clear(screen.getByRole('textbox', { name: 'Name' }))
    await user.click(screen.getByRole('button', { name: 'Save document' }))
    expect(
      await screen.findByText('Give the document a name.'),
    ).toBeInTheDocument()
    expect(addDocument).not.toHaveBeenCalled()
  })

  test('the tenancy is asked only for a lease', async () => {
    const { user } = setup()
    expect(screen.queryByRole('group', { name: 'Tenancy' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Lease' }))
    const group = screen.getByRole('group', { name: 'Tenancy' })
    expect(group).toHaveTextContent('Aino Koski')
    expect(group).toHaveTextContent('No tenancy')
    expect(screen.getByRole('button', { name: /Aino Koski/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  test('saves the document as form data', async () => {
    addDocument.mockResolvedValue({ ok: true, documentId: 'd1' })
    const { user, onSaved } = setup()
    await user.upload(
      screen.getByLabelText('Take a photo or choose a file'),
      pdf('sopimus.pdf'),
    )
    await user.click(screen.getByRole('button', { name: 'Lease' }))
    await user.click(screen.getByRole('button', { name: 'Save document' }))
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith('d1')
    })
    const [call] = addDocument.mock.calls as [{ data: FormData }][]
    const data = call[0].data
    expect(data.get('propertyId')).toBe('flat')
    expect(data.get('kind')).toBe('lease')
    expect(data.get('name')).toBe('sopimus')
    expect(data.get('tenancyId')).toBe('t1')
    expect((data.get('file') as File).name).toBe('sopimus.pdf')
  })

  test('the quota alert is shown', async () => {
    addDocument.mockResolvedValue({ ok: false, reason: 'storage_quota_full' })
    const { user } = setup()
    await user.upload(
      screen.getByLabelText('Take a photo or choose a file'),
      pdf('a.pdf'),
    )
    await user.click(screen.getByRole('button', { name: 'Save document' }))
    expect(await screen.findByText('Storage is full')).toBeInTheDocument()
  })

  test('a refused file shows its reason under the file', async () => {
    addDocument.mockResolvedValue({
      ok: false,
      reason: 'document_unsupported_type',
    })
    const { user } = setup()
    await user.upload(
      screen.getByLabelText('Take a photo or choose a file'),
      pdf('a.pdf'),
    )
    await user.click(screen.getByRole('button', { name: 'Save document' }))
    expect(await screen.findByText(/must be an image/)).toBeInTheDocument()
  })
})

describe('Editing a document', () => {
  const lease: DocumentDetails = {
    id: 'd1',
    propertyId: 'flat',
    kind: 'lease',
    category: null,
    name: 'Vuokrasopimus Aino',
    date: '2025-03-01',
    contentType: 'application/pdf',
    size: 1000,
    tenancyId: 't1',
    tenantName: 'Aino Koski',
    filename: 'a.pdf',
    uploadedBy: { id: 'annika', name: 'Annika' },
    createdAt: new Date(0),
  }

  test('has no file field, and saves the changes', async () => {
    updateDocument.mockResolvedValue({ ok: true })
    const { user, onSaved } = setup(lease)
    expect(screen.queryByLabelText('Take a photo or choose a file')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Other' }))
    await user.click(screen.getByRole('button', { name: 'Save document' }))
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith('d1')
    })
    expect(updateDocument).toHaveBeenCalledWith({
      data: {
        propertyId: 'flat',
        documentId: 'd1',
        category: '',
        kind: 'other',
        name: 'Vuokrasopimus Aino',
        date: '01/03/2025',
        tenancyId: '',
      },
    })
  })
})

describe('A lease opened from the tenancy page', () => {
  test('Adding the lease from the tenancy page', () => {
    setup(undefined, { defaultKind: 'lease', defaultTenancyId: 't0' })
    expect(screen.getByRole('button', { name: 'Lease' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(
      screen.getByRole('button', { name: /Pekka Virtanen/ }),
    ).toHaveAttribute('aria-pressed', 'true')
  })

  test('the current tenancy is preselected without one in the address', () => {
    setup(undefined, { defaultKind: 'lease' })
    expect(screen.getByRole('button', { name: /Aino Koski/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })
})

describe('Choosing whether charge invoices are read', () => {
  const switchName = 'Read the charges with AI'
  const choose = (user: ReturnType<typeof userEvent.setup>, kind: string) =>
    user.click(screen.getByRole('button', { name: kind }))

  test('The switch is on the add form for a charge invoice', async () => {
    const { user } = setup(undefined, {
      chargeReading: { offered: true, on: true },
    })
    expect(screen.queryByRole('switch', { name: switchName })).toBeNull()

    await choose(user, 'Housing company paper')

    expect(screen.getByRole('switch', { name: switchName })).toBeChecked()
    expect(
      screen.getByRole('button', { name: 'How the receipt is read' }),
    ).toBeInTheDocument()

    await choose(user, 'Other')

    expect(screen.queryByRole('switch', { name: switchName })).toBeNull()
  })

  test('no switch where the flat cannot be read', async () => {
    const { user } = setup(undefined, {
      chargeReading: { offered: false, on: false },
    })
    await choose(user, 'Housing company paper')
    expect(screen.queryByRole('switch', { name: switchName })).toBeNull()
  })

  test('Adding a charge invoice reads it', async () => {
    addDocument.mockResolvedValue({ ok: true, documentId: 'd1' })
    const { user, onSaved } = setup(undefined, {
      chargeReading: { offered: true, on: true },
    })
    await user.upload(
      screen.getByLabelText('Take a photo or choose a file'),
      pdf('vastike.pdf'),
    )
    await choose(user, 'Housing company paper')
    await user.click(screen.getByRole('button', { name: 'Save document' }))

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith('d1', { readCharges: true })
    })
  })

  test('Turning reading off on the add form', async () => {
    addDocument.mockResolvedValue({ ok: true, documentId: 'd1' })
    const { user, onSaved } = setup(undefined, {
      chargeReading: { offered: true, on: true },
    })
    await user.upload(
      screen.getByLabelText('Take a photo or choose a file'),
      pdf('vastike.pdf'),
    )
    await choose(user, 'Housing company paper')
    await user.click(screen.getByRole('switch', { name: switchName }))
    await user.click(screen.getByRole('button', { name: 'Save document' }))

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith('d1')
    })
    expect(setReceiptReading).toHaveBeenCalledWith({ data: { on: false } })
  })
})

describe('A file handed over from the entry form', () => {
  test('The link brings the file along', async () => {
    handOver('flat', pdf('vastikelasku.pdf'))
    setup()

    expect(await screen.findByText('vastikelasku.pdf')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue(
      'vastikelasku',
    )
  })

  test('the file is taken once: a reload opens the form without it', async () => {
    handOver('flat', pdf('vastikelasku.pdf'))
    const first = setup()
    expect(await screen.findByText('vastikelasku.pdf')).toBeInTheDocument()
    expect(takeHandedOver('flat')).toBeUndefined()
    first.unmount()

    setup()

    expect(screen.queryByText('vastikelasku.pdf')).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('')
  })

  test("a flat's form doesn't take another flat's file", () => {
    handOver('another', pdf('muu.pdf'))
    setup()

    expect(screen.queryByText('muu.pdf')).toBeNull()
    expect(takeHandedOver('another')?.name).toBe('muu.pdf')
  })

  test('editing a document takes no file', () => {
    handOver('flat', pdf('vastikelasku.pdf'))
    setup({
      id: 'd1',
      kind: 'other',
      name: 'Vanha',
      date: '2026-11-01',
      tenancyId: null,
    } as DocumentDetails)

    expect(screen.queryByText('vastikelasku.pdf')).toBeNull()
    expect(takeHandedOver('flat')).toBeDefined()
  })
})
