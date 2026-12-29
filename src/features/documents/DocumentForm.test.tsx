import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { DocumentDetails } from './document.repository.server'
import { DocumentForm } from './DocumentForm'
import { handOver, takeHandedOver } from './handoff'
import { tenantNamed } from '#/test/tenants'

// The tests' language is English, so the form is in English. jsdom has
// no image decoding, so the file is a PDF, which is sent as it is.
const addDocument = vi.hoisted(() => vi.fn())
const updateDocument = vi.hoisted(() => vi.fn())
vi.mock('./functions', () => ({ addDocument, updateDocument }))
const setReceiptReading = vi.hoisted(() => vi.fn())
vi.mock('#/features/receipt-reading/functions', () => ({ setReceiptReading }))
const readPaper = vi.hoisted(() => vi.fn())
const attachReading = vi.hoisted(() => vi.fn())
vi.mock('#/features/charge-invoice-reading/functions', () => ({
  readPaper,
  attachReading,
}))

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
    defaultKind?: 'lease' | 'housing_company'
    defaultCategory?: 'charges'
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
  readPaper.mockReset()
  attachReading.mockReset()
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
    tenants: [tenantNamed('Aino Koski')],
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
      expect(onSaved).toHaveBeenCalledWith('d1', 'other')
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
  const switchName = 'Read with AI'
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
    expect(
      screen.getByText('At most the first 12 pages of the file are read.'),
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

describe("A housing company paper's category", () => {
  const categoryButtons = () =>
    screen
      .getAllByRole('button')
      .filter((button) => button.hasAttribute('aria-pressed'))
      .map((button) => button.textContent)

  test('The category is asked only of a housing company paper', async () => {
    const { user } = setup()
    expect(screen.queryByRole('button', { name: 'Minutes' })).toBeNull()

    await user.click(
      screen.getByRole('button', { name: 'Housing company paper' }),
    )

    expect(categoryButtons()).toEqual(
      expect.arrayContaining([
        'None',
        'Charge notice or invoice',
        'Notice',
        'Notice of general meeting',
        'Minutes',
        'Financial statement',
      ]),
    )
    expect(screen.getByRole('button', { name: 'None' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await user.click(screen.getByRole('button', { name: 'Lease' }))

    expect(screen.queryByRole('button', { name: 'Minutes' })).toBeNull()
  })

  test('The user chooses the category', async () => {
    addDocument.mockResolvedValue({ ok: true, documentId: 'd1' })
    const { user, onSaved } = setup()
    await user.upload(
      screen.getByLabelText('Take a photo or choose a file'),
      pdf('kokous.pdf'),
    )
    await user.click(
      screen.getByRole('button', { name: 'Housing company paper' }),
    )
    await user.click(
      screen.getByRole('button', { name: 'Notice of general meeting' }),
    )
    await user.click(screen.getByRole('button', { name: 'Save document' }))

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith('d1')
    })
    const data = addDocument.mock.calls[0]?.[0] as { data: FormData }
    expect(data.data.get('kind')).toBe('housing_company')
    expect(data.data.get('category')).toBe('meeting_invitation')
  })

  test('a lease sends no category', async () => {
    addDocument.mockResolvedValue({ ok: true, documentId: 'd1' })
    const { user } = setup()
    await user.upload(
      screen.getByLabelText('Take a photo or choose a file'),
      pdf('sopimus.pdf'),
    )
    await user.click(
      screen.getByRole('button', { name: 'Housing company paper' }),
    )
    await user.click(screen.getByRole('button', { name: 'Minutes' }))
    await user.click(screen.getByRole('button', { name: 'Lease' }))
    await user.click(screen.getByRole('button', { name: 'Save document' }))

    await waitFor(() => {
      expect(addDocument).toHaveBeenCalled()
    })
    const data = addDocument.mock.calls[0]?.[0] as { data: FormData }
    expect(data.data.get('category')).toBe('')
  })

  test('the link from the entry form opens with the category charges', () => {
    setup(undefined, {
      defaultKind: 'housing_company',
      defaultCategory: 'charges',
    })

    expect(
      screen.getByRole('button', { name: 'Charge notice or invoice' }),
    ).toHaveAttribute('aria-pressed', 'true')
  })

  test('the form says an empty category is filled in while the switch is on', async () => {
    const { user } = setup(undefined, {
      defaultKind: 'housing_company',
      chargeReading: { offered: true, on: true },
    })
    const line =
      'If you leave the category empty, AI fills it in from the reading.'

    expect(screen.getByText(line)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Minutes' }))
    expect(screen.queryByText(line)).toBeNull()

    await user.click(screen.getByRole('button', { name: 'None' }))
    await user.click(screen.getByRole('switch', { name: 'Read with AI' }))
    expect(screen.queryByText(line)).toBeNull()
  })

  test('editing opens with the document kind and category', async () => {
    const paper: DocumentDetails = {
      id: 'd2',
      propertyId: 'flat',
      kind: 'housing_company',
      category: 'minutes',
      name: 'Yhtiökokous 2025',
      date: '2025-05-15',
      contentType: 'application/pdf',
      size: 1000,
      tenancyId: null,
      tenants: null,
      filename: 'k.pdf',
      uploadedBy: { id: 'annika', name: 'Annika' },
      createdAt: new Date(0),
    }
    updateDocument.mockResolvedValue({ ok: true })
    const { user, onSaved } = setup(paper)

    expect(screen.getByRole('button', { name: 'Minutes' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.queryByRole('switch', { name: 'Read with AI' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Notice' }))
    await user.click(screen.getByRole('button', { name: 'Save document' }))

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith('d2', 'notice')
    })
    expect(updateDocument).toHaveBeenCalledWith({
      data: expect.objectContaining({
        kind: 'housing_company',
        category: 'notice',
      }) as unknown,
    })
  })
})

describe('Filling in a document from its paper', () => {
  const reading = (more: Record<string, unknown> = {}) => ({
    ok: true,
    suggestion: {
      name: 'Vastikelasku 7/2026–6/2027',
      date: '2026-07-01',
      category: 'charges',
    },
    sealed: 'sealed text',
    ...more,
  })
  const housing = {
    defaultKind: 'housing_company' as const,
    chargeReading: { offered: true, on: true },
  }
  const fileInput = () => screen.getByLabelText('Take a photo or choose a file')
  const name = () => screen.getByRole('textbox', { name: 'Name' })
  const date = () => screen.getByRole('textbox', { name: 'Document date' })
  const pressed = (label: string) =>
    screen.getByRole('button', { name: label }).getAttribute('aria-pressed')

  test('The fields are in order: kind, switch, file, category, name, date', () => {
    setup(undefined, housing)

    const order = [
      screen.getByRole('group', { name: 'Kind' }),
      screen.getByRole('switch', { name: 'Read with AI' }),
      fileInput(),
      screen.getByRole('group', { name: 'Category' }),
      name(),
      date(),
    ]
    for (let i = 1; i < order.length; i += 1) {
      expect(
        order[i - 1]?.compareDocumentPosition(order[i]) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    }
  })

  test('A paper fills in the document', async () => {
    readPaper.mockResolvedValue(reading())
    const { user } = setup(undefined, housing)

    await user.upload(fileInput(), pdf('529605414308779.pdf'))

    await waitFor(() => {
      expect(name()).toHaveValue('Vastikelasku 7/2026–6/2027')
    })
    expect(date()).toHaveValue('01/07/2026')
    expect(pressed('Charge notice or invoice')).toBe('true')
    expect(screen.getAllByText('From the document')).toHaveLength(3)
    expect(
      screen.getByText(/The details were filled in from the document/),
    ).toBeInTheDocument()
    expect(readPaper).toHaveBeenCalledTimes(1)
    const sent = (readPaper.mock.calls[0]?.[0] as { data: FormData }).data
    expect(sent.get('kind')).toBe('housing_company')
    expect(sent.get('propertyId')).toBe('flat')
  })

  test('A field the user changed is kept', async () => {
    let finish: (value: unknown) => void = () => {
      // Replaced below.
    }
    readPaper.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    const { user } = setup(undefined, housing)
    await user.upload(fileInput(), pdf('a.pdf'))

    await user.clear(name())
    await user.type(name(), 'Uudet vastikkeet')
    await user.click(screen.getByRole('button', { name: 'Minutes' }))
    finish(
      reading({
        suggestion: {
          name: 'Muu nimi',
          date: '2026-07-01',
          category: 'notice',
        },
      }),
    )

    await waitFor(() => {
      expect(date()).toHaveValue('01/07/2026')
    })
    expect(name()).toHaveValue('Uudet vastikkeet')
    expect(pressed('Minutes')).toBe('true')
    expect(screen.getAllByText('From the document')).toHaveLength(1)
  })

  test('Changing a field filled in from the paper removes its mark', async () => {
    readPaper.mockResolvedValue(reading())
    const { user } = setup(undefined, housing)
    await user.upload(fileInput(), pdf('a.pdf'))
    await waitFor(() => {
      expect(screen.getAllByText('From the document')).toHaveLength(3)
    })

    await user.clear(name())
    await user.type(name(), 'Vastikkeet 2026')

    expect(screen.getAllByText('From the document')).toHaveLength(2)
    expect(date()).toHaveValue('01/07/2026')
    expect(pressed('Charge notice or invoice')).toBe('true')
  })

  test('the demo says that nothing is sent to AI', async () => {
    readPaper.mockRejectedValue(
      new Response(null, {
        status: 403,
        headers: { 'x-demo-refused': 'ai' },
      }),
    )
    const { user } = setup(undefined, housing)

    await user.upload(fileInput(), pdf('a.pdf'))

    expect(
      await screen.findByText('The demo sends nothing to AI'),
    ).toBeInTheDocument()
    expect(screen.queryByText(/couldn't be read/)).toBeNull()
  })

  test('A file chosen before the kind waits for the button', async () => {
    readPaper.mockResolvedValue(reading())
    const { user } = setup(undefined, {
      chargeReading: { offered: true, on: true },
    })
    await user.upload(fileInput(), pdf('vuokrasopimus.pdf'))

    await user.click(
      screen.getByRole('button', { name: 'Housing company paper' }),
    )

    expect(readPaper).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Read with AI' }))
    await waitFor(() => {
      expect(name()).toHaveValue('Vastikelasku 7/2026–6/2027')
    })
    expect(readPaper).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: 'Read with AI' })).toBeNull()
  })

  test("A replaced paper's reading is dropped", async () => {
    readPaper.mockResolvedValueOnce(reading())
    readPaper.mockResolvedValueOnce(
      reading({
        suggestion: { name: 'Kutsu', date: null, category: null },
      }),
    )
    const { user } = setup(undefined, housing)
    await user.upload(fileInput(), pdf('eka.pdf'))
    await waitFor(() => {
      expect(name()).toHaveValue('Vastikelasku 7/2026–6/2027')
    })

    await user.upload(fileInput(), pdf('Kutsu.pdf'))

    await waitFor(() => {
      expect(readPaper).toHaveBeenCalledTimes(2)
    })
    await waitFor(() => {
      expect(name()).toHaveValue('Kutsu')
    })
    expect(date()).toHaveValue('25/11/2026')
    expect(pressed('None')).toBe('true')
    expect(screen.queryAllByText('From the document')).toHaveLength(1)
  })

  test('Changing the kind and back reads once', async () => {
    readPaper.mockResolvedValue(reading())
    const { user } = setup(undefined, housing)
    await user.upload(fileInput(), pdf('a.pdf'))
    await waitFor(() => {
      expect(screen.getAllByText('From the document')).toHaveLength(3)
    })

    await user.click(screen.getByRole('button', { name: 'Other' }))

    expect(name()).toHaveValue('Vastikelasku 7/2026–6/2027')
    expect(date()).toHaveValue('01/07/2026')
    expect(screen.queryByText('From the document')).toBeNull()

    await user.click(
      screen.getByRole('button', { name: 'Housing company paper' }),
    )

    expect(screen.getAllByText('From the document')).toHaveLength(3)
    expect(pressed('Charge notice or invoice')).toBe('true')
    expect(readPaper).toHaveBeenCalledTimes(1)
  })

  test('A document saved as another kind has no reading', async () => {
    readPaper.mockResolvedValue(reading())
    addDocument.mockResolvedValue({ ok: true, documentId: 'd1' })
    const { user, onSaved } = setup(undefined, housing)
    await user.upload(fileInput(), pdf('a.pdf'))
    await waitFor(() => {
      expect(screen.getAllByText('From the document')).toHaveLength(3)
    })
    await user.click(screen.getByRole('button', { name: 'Other' }))

    await user.click(screen.getByRole('button', { name: 'Save document' }))

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith('d1')
    })
    const sent = (addDocument.mock.calls[0]?.[0] as { data: FormData }).data
    expect(sent.get('name')).toBe('Vastikelasku 7/2026–6/2027')
    expect(sent.get('category')).toBe('')
    expect(sent.has('reading')).toBe(false)
  })

  test('Saving sends the reading with the file that was read', async () => {
    readPaper.mockResolvedValue(reading())
    addDocument.mockResolvedValue({ ok: true, documentId: 'd1' })
    const { user, onSaved } = setup(undefined, housing)
    await user.upload(fileInput(), pdf('a.pdf'))
    await waitFor(() => {
      expect(screen.getAllByText('From the document')).toHaveLength(3)
    })

    await user.click(screen.getByRole('button', { name: 'Save document' }))

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith('d1')
    })
    const sent = (addDocument.mock.calls[0]?.[0] as { data: FormData }).data
    expect(sent.get('reading')).toBe('sealed text')
    const read = (readPaper.mock.calls[0]?.[0] as { data: FormData }).data
    // The same prepared file is read and saved.
    expect(sent.get('file')).toBe(read.get('file'))
    expect(attachReading).not.toHaveBeenCalled()
  })

  test('Saving before the reading has come follows it', async () => {
    let finish: (value: unknown) => void = () => {
      // Replaced below.
    }
    readPaper.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    attachReading.mockResolvedValue({
      ok: true,
      stored: true,
      hasReading: true,
    })
    addDocument.mockResolvedValue({ ok: true, documentId: 'd1' })
    const { user, onSaved } = setup(undefined, housing)
    await user.upload(fileInput(), pdf('Liite 1.pdf'))

    await user.click(screen.getByRole('button', { name: 'Save document' }))
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith('d1')
    })

    const sent = (addDocument.mock.calls[0]?.[0] as { data: FormData }).data
    expect(sent.get('name')).toBe('Liite 1')
    expect(sent.has('reading')).toBe(false)
    finish(reading())
    await waitFor(() => {
      expect(attachReading).toHaveBeenCalledWith({
        data: { propertyId: 'flat', documentId: 'd1', reading: 'sealed text' },
      })
    })
  })

  test('Turning reading off keeps what was filled in and stores no reading', async () => {
    readPaper.mockResolvedValue(reading())
    addDocument.mockResolvedValue({ ok: true, documentId: 'd1' })
    const { user, onSaved } = setup(undefined, housing)
    await user.upload(fileInput(), pdf('a.pdf'))
    await waitFor(() => {
      expect(screen.getAllByText('From the document')).toHaveLength(3)
    })

    await user.click(screen.getByRole('switch', { name: 'Read with AI' }))

    expect(name()).toHaveValue('Vastikelasku 7/2026–6/2027')
    expect(screen.getAllByText('From the document')).toHaveLength(3)
    await user.click(screen.getByRole('button', { name: 'Save document' }))
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith('d1')
    })
    const sent = (addDocument.mock.calls[0]?.[0] as { data: FormData }).data
    expect(sent.has('reading')).toBe(false)
  })

  test('Turning reading on reads the chosen paper', async () => {
    readPaper.mockResolvedValue(reading())
    const { user } = setup(undefined, {
      defaultKind: 'housing_company',
      chargeReading: { offered: true, on: false },
    })
    await user.upload(fileInput(), pdf('a.pdf'))
    expect(readPaper).not.toHaveBeenCalled()

    await user.click(screen.getByRole('switch', { name: 'Read with AI' }))

    await waitFor(() => {
      expect(name()).toHaveValue('Vastikelasku 7/2026–6/2027')
    })
    expect(setReceiptReading).toHaveBeenCalledWith({ data: { on: true } })
  })

  test('A reading that fails on the form', async () => {
    readPaper.mockResolvedValue({ ok: false, reason: 'reading_unavailable' })
    addDocument.mockResolvedValue({ ok: true, documentId: 'd1' })
    const { user, onSaved } = setup(undefined, housing)

    await user.upload(fileInput(), pdf('Liite 1.pdf'))

    expect(
      await screen.findByText(/The document couldn't be read right now/),
    ).toBeInTheDocument()
    expect(name()).toHaveValue('Liite 1')
    expect(
      screen.getByRole('button', { name: 'Read with AI' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save document' }))
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith('d1')
    })
    expect(
      (addDocument.mock.calls[0]?.[0] as { data: FormData }).data.has(
        'reading',
      ),
    ).toBe(false)
  })

  test("The day's readings are used up on the form", async () => {
    readPaper.mockResolvedValue({
      ok: false,
      reason: 'reading_limit_reached',
      availableAt: new Date(Date.now() + 3_600_000).toISOString(),
    })
    const { user } = setup(undefined, housing)

    await user.upload(fileInput(), pdf('a.pdf'))

    expect(
      await screen.findByText(/Today's readings are used up/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Read with AI' })).toBeNull()
  })

  test('A charge invoice too large to read', async () => {
    addDocument.mockResolvedValue({ ok: true, documentId: 'd1' })
    const { user, onSaved } = setup(undefined, housing)
    const large = new File([new Uint8Array(2_097_153)], 'skannaus.pdf', {
      type: 'application/pdf',
    })

    await user.upload(fileInput(), large)

    expect(
      await screen.findByText(/The file is too large to be read/),
    ).toBeInTheDocument()
    expect(readPaper).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Read with AI' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Save document' }))
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith('d1')
    })
  })

  test('Nothing to fill in was found', async () => {
    readPaper.mockResolvedValue(
      reading({ suggestion: { name: null, date: null, category: null } }),
    )
    const { user } = setup(undefined, housing)

    await user.upload(fileInput(), pdf('Valtakirja.pdf'))

    expect(
      await screen.findByText(/No name, date or category was found/),
    ).toBeInTheDocument()
    expect(name()).toHaveValue('Valtakirja')
    expect(screen.queryByText('From the document')).toBeNull()
  })

  test('The file brought from the entry form is read when the form opens', async () => {
    readPaper.mockResolvedValue(reading())
    handOver('flat', pdf('vastikelasku.pdf'))

    setup(undefined, housing)

    await waitFor(() => {
      expect(name()).toHaveValue('Vastikelasku 7/2026–6/2027')
    })
    expect(readPaper).toHaveBeenCalledTimes(1)
  })
})
