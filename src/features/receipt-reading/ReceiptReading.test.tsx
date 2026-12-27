import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { TransactionForm } from '#/features/transactions/TransactionForm'
import type { Suggestion } from './suggestion'

// jsdom's browser language is English, so the form is in English.
type Answer =
  | { ok: true; suggestion: Suggestion }
  | { ok: false; reason: string; availableAt?: string }
const readReceipt = vi.fn<(input: { data: FormData }) => Promise<Answer>>()
const setReceiptReading =
  vi.fn<(input: { data: { on: boolean } }) => Promise<unknown>>()
vi.mock('./functions', () => ({
  setReceiptReading: (input: { data: { on: boolean } }) =>
    setReceiptReading(input),
  readReceipt: (input: { data: FormData }) => readReceipt(input),
}))
const createTransaction =
  vi.fn<(input: { data: FormData }) => Promise<unknown>>()
vi.mock('#/features/transactions/functions', () => ({
  createTransaction: (input: { data: FormData }) => createTransaction(input),
  updateTransaction: vi.fn(),
  deleteTransaction: vi.fn(),
}))
const clientLogInfo = vi.fn<(...args: unknown[]) => void>()
const clientLogError = vi.fn<(...args: unknown[]) => void>()
vi.mock('#/lib/client-log', () => ({
  clientLog: {
    info: (...args: unknown[]) => {
      clientLogInfo(...args)
    },
    error: (...args: unknown[]) => {
      clientLogError(...args)
    },
  },
}))
// The router's link needs a router; the card's link is checked by its target.
vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  createLink:
    () =>
    (props: { children: ReactNode; to: string }): ReactNode => (
      <a href={props.to}>{props.children}</a>
    ),
}))

const flat = {
  id: 'k',
  streetAddress: 'Koivupolku 7 A 4',
  postcode: '00100',
  city: 'Helsinki',
  roomCount: 1 as const,
  floorArea: 310,
}

const receipt: Suggestion = {
  kind: 'receipt',
  amount: 6415,
  date: '2026-11-14',
  category: 'insurance',
  note: 'Seinämaali ja maalitela · Rauta-Esimerkki Oy',
}

const pdf = (name = 'kuitti.pdf') =>
  new File(['%PDF-1.7'], name, { type: 'application/pdf' })

function setup(readable: string[] = ['k'], on = true, flats = [flat]) {
  const user = userEvent.setup()
  render(
    <TransactionForm
      flats={flats}
      initialFlatId="k"
      pickFlat={flats.length > 1}
      today="2026-12-24"
      onSaved={() => Promise.resolve()}
      onClose={vi.fn()}
      receiptReading={{ readable, on }}
    />,
  )
  const choose = (file = pdf()) =>
    user.upload(screen.getByLabelText('Take a photo or choose a file'), file)
  return { user, choose }
}

const amount = () => screen.getByRole('textbox', { name: 'Amount' })
const date = () => screen.getByRole('textbox', { name: 'Date' })
const note = () => screen.getByRole('textbox', { name: 'Description' })
const readingSwitch = () =>
  screen.getByRole('switch', { name: 'Fill in the details with AI' })
// The card's status comes first; the category's tax hint is a status too.
const card = () => screen.getAllByRole('status')[0]

/** A reading that answers when `finish` is called. */
function slowReading() {
  let finish: (answer: Answer) => void = () => undefined
  readReceipt.mockReturnValueOnce(
    new Promise<Answer>((resolve) => {
      finish = resolve
    }),
  )
  return (answer: Answer) => {
    finish(answer)
  }
}

/** A stored choice that is answered when `finish` is called. */
function slowStore() {
  let finish: () => void = () => undefined
  setReceiptReading.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = () => {
        resolve({ ok: true })
      }
    }),
  )
  return () => {
    finish()
  }
}

/** The choices sent to be stored, in order. */
const storedChoices = () =>
  setReceiptReading.mock.calls.map(([input]) => input.data.on)

const settle = () => new Promise((resolve) => setTimeout(resolve, 20))

/** Chooses a file whose reading ends in `answer`. */
const finishWith = async (answer: Answer | Error) => {
  if (answer instanceof Error) {
    readReceipt.mockRejectedValue(answer)
  } else {
    readReceipt.mockResolvedValue(answer)
  }
  const view = setup()
  await view.choose()
  return view
}

beforeEach(() => {
  readReceipt.mockReset()
  setReceiptReading.mockReset()
  setReceiptReading.mockResolvedValue({ ok: true })
  createTransaction.mockReset()
  clientLogInfo.mockReset()
  clientLogError.mockReset()
})

describe('Reading a receipt into the entry form', () => {
  test('A photo fills in the entry', async () => {
    readReceipt.mockResolvedValue({ ok: true, suggestion: receipt })
    const { choose } = setup()

    await choose()

    await waitFor(() => {
      expect(amount()).toHaveValue('64.15')
    })
    expect(date()).toHaveValue('14/11/2026')
    expect(note()).toHaveValue(receipt.note)
    expect(screen.getByRole('button', { name: 'Insurance' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(amount()).toHaveAccessibleDescription('From the receipt')
    expect(note()).toHaveAccessibleDescription('From the receipt')
    expect(card()).toHaveTextContent(
      'The details were filled in from the receipt. Check them.',
    )
  })

  test('the file is sent with the flat', async () => {
    readReceipt.mockResolvedValue({ ok: true, suggestion: receipt })
    const { choose } = setup()

    await choose()

    await waitFor(() => {
      expect(readReceipt).toHaveBeenCalledTimes(1)
    })
    const sent = readReceipt.mock.calls[0][0].data
    expect(sent.get('propertyId')).toBe('k')
    expect((sent.get('receipt') as File).name).toBe('kuitti.pdf')
  })

  test('The card tells what reading does', async () => {
    const { user } = setup()

    expect(readingSwitch()).toBeChecked()
    await user.click(
      screen.getByRole('button', { name: 'How the receipt is read' }),
    )

    const dialog = await screen.findByRole('dialog', {
      name: 'How the receipt is read',
    })
    expect(dialog).toHaveTextContent(
      'fills in the amount, date, category and description',
    )
    expect(dialog).toHaveTextContent('Mistral AI in the EU or the EEA')
    expect(dialog).toHaveTextContent('Up to 20 pages')
    expect(
      within(dialog).getByRole('link', { name: 'Privacy notice' }),
    ).toHaveAttribute('href', '/privacy')
  })

  test('Changing the flat while a receipt is read', async () => {
    const finish = slowReading()
    const other = { ...flat, id: 'u', streetAddress: 'Kuusikuja 3 B 12' }
    const { user, choose } = setup(['k'], true, [flat, other])
    await choose()

    await user.click(screen.getByRole('button', { name: /Koivupolku 7 A 4/ }))
    await user.click(screen.getByRole('radio', { name: /Kuusikuja 3 B 12/ }))
    finish({ ok: true, suggestion: receipt })

    await waitFor(() => {
      expect(amount()).toHaveValue('64.15')
    })
    expect(amount()).toHaveAccessibleDescription('From the receipt')
    expect(card()).toHaveTextContent('Check them.')
    expect(
      await screen.findByRole('button', { name: /Kuusikuja 3 B 12/ }),
    ).toBeInTheDocument()
    expect(readReceipt).toHaveBeenCalledTimes(1)
  })

  test('A field the user typed in is kept', async () => {
    const finish = slowReading()
    const { user, choose } = setup()
    await choose()
    await user.type(amount(), '60.00')

    finish({ ok: true, suggestion: receipt })

    await waitFor(() => {
      expect(date()).toHaveValue('14/11/2026')
    })
    expect(amount()).toHaveValue('60.00')
    expect(amount()).not.toHaveAccessibleDescription('From the receipt')
    expect(note()).toHaveAccessibleDescription('From the receipt')
  })

  test('a prefill doesn’t count as the user’s change', async () => {
    readReceipt.mockResolvedValueOnce({ ok: true, suggestion: receipt })
    const { choose } = setup()
    await choose()
    await waitFor(() => {
      expect(amount()).toHaveValue('64.15')
    })

    // A second photo is read too, and its values replace the first reading's.
    readReceipt.mockResolvedValueOnce({
      ok: true,
      suggestion: { ...receipt, amount: 1200 },
    })
    await choose(pdf('toinen.pdf'))

    await waitFor(() => {
      expect(amount()).toHaveValue('12.00')
    })
  })

  test('Changing a filled field removes its mark', async () => {
    readReceipt.mockResolvedValue({ ok: true, suggestion: receipt })
    const { user, choose } = setup()
    await choose()
    await waitFor(() => {
      expect(amount()).toHaveValue('64.15')
    })

    await user.clear(amount())
    await user.type(amount(), '64.00')

    expect(amount()).not.toHaveAccessibleDescription('From the receipt')
    expect(note()).toHaveAccessibleDescription('From the receipt')
    expect(date()).toHaveAccessibleDescription('From the receipt')
  })

  test('choosing a category by hand removes the category’s mark', async () => {
    readReceipt.mockResolvedValue({ ok: true, suggestion: receipt })
    const { user, choose } = setup()
    await choose()
    const group = await screen.findByRole('group', { name: 'Category' })
    await waitFor(() => {
      expect(within(group).getByText('From the receipt')).toBeVisible()
    })

    await user.click(screen.getByRole('button', { name: 'Annual repair' }))

    expect(within(group).queryByText('From the receipt')).toBeNull()
  })

  test('Saving while the receipt is read', async () => {
    const finish = slowReading()
    createTransaction.mockResolvedValue({ ok: true, transactionId: 't1' })
    const { user, choose } = setup()
    await user.type(amount(), '64.15')
    await choose()

    await user.click(screen.getByRole('button', { name: 'Save expense' }))
    await waitFor(() => {
      expect(createTransaction).toHaveBeenCalledTimes(1)
    })
    finish({ ok: true, suggestion: { ...receipt, amount: 100 } })

    const saved = createTransaction.mock.calls[0][0].data
    expect(saved.get('amount')).toBe('64.15')
    expect(saved.get('receipt')).toBeInstanceOf(File)
    expect(amount()).toHaveValue('64.15')
  })

  test("A replaced photo's reading is dropped", async () => {
    const first = slowReading()
    const { choose } = setup()
    await choose(pdf('eka.pdf'))
    const second = slowReading()
    await choose(pdf('toka.pdf'))

    second({ ok: true, suggestion: { ...receipt, amount: 2000 } })
    await waitFor(() => {
      expect(amount()).toHaveValue('20.00')
    })
    first({ ok: true, suggestion: receipt })

    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(amount()).toHaveValue('20.00')
  })

  test('removing the file drops the reading and the marks', async () => {
    const finish = slowReading()
    const { user, choose } = setup()
    await choose()
    await user.click(screen.getByRole('button', { name: 'Remove the receipt' }))

    finish({ ok: true, suggestion: receipt })

    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(amount()).toHaveValue('')
    expect(card()).toBeEmptyDOMElement()
  })

  test('removing the file after its reading removes the marks', async () => {
    readReceipt.mockResolvedValue({ ok: true, suggestion: receipt })
    createTransaction.mockResolvedValue({ ok: true, transactionId: 't1' })
    const { user, choose } = setup()
    await choose()
    await waitFor(() => {
      expect(amount()).toHaveValue('64.15')
    })

    await user.click(screen.getByRole('button', { name: 'Remove the receipt' }))

    expect(screen.queryByText('From the receipt')).toBeNull()
    expect(amount()).toHaveValue('64.15')
    await user.click(screen.getByRole('button', { name: 'Save expense' }))
    await waitFor(() => {
      expect(createTransaction).toHaveBeenCalledTimes(1)
    })
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Save expense' })).toBeEnabled()
    })
    expect(clientLogInfo).not.toHaveBeenCalled()
  })

  test("a new file whose reading fails has none of the first one's marks", async () => {
    readReceipt
      .mockResolvedValueOnce({ ok: true, suggestion: receipt })
      .mockResolvedValueOnce({ ok: false, reason: 'reading_unavailable' })
    const { choose } = setup()
    await choose()
    await waitFor(() => {
      expect(screen.getAllByText('From the receipt')).not.toHaveLength(0)
    })

    await choose(pdf('toinen.pdf'))

    await waitFor(() => {
      expect(card()).toHaveTextContent(/couldn't be read/)
    })
    expect(screen.queryByText('From the receipt')).toBeNull()
  })

  test('pressing the chosen type again keeps the category and its mark', async () => {
    readReceipt.mockResolvedValue({ ok: true, suggestion: receipt })
    const { user, choose } = setup()
    await choose()
    await waitFor(() => {
      expect(amount()).toHaveValue('64.15')
    })
    const marks = screen.getAllByText('From the receipt').length

    await user.click(screen.getByRole('button', { name: 'Expense' }))

    expect(screen.getByRole('button', { name: 'Insurance' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getAllByText('From the receipt')).toHaveLength(marks)
  })

  test('An income is not read', async () => {
    const { user, choose } = setup()
    await user.click(screen.getByRole('button', { name: 'Income' }))

    await choose()

    expect(readReceipt).not.toHaveBeenCalled()
    expect(screen.queryByText(/fills in the amount/)).toBeNull()
    expect(screen.getAllByRole('status')).toHaveLength(1)
  })

  test('Choosing income removes the marks', async () => {
    readReceipt.mockResolvedValue({ ok: true, suggestion: receipt })
    createTransaction.mockResolvedValue({ ok: true, transactionId: 't1' })
    const { user, choose } = setup()
    await choose()
    await waitFor(() => {
      expect(amount()).toHaveValue('64.15')
    })

    await user.click(screen.getByRole('button', { name: 'Income' }))

    expect(screen.queryByText('From the receipt')).toBeNull()
    expect(amount()).toHaveValue('64.15')
    expect(date()).toHaveValue('14/11/2026')
    expect(note()).toHaveValue(receipt.note)

    // The saved income is no reviewed reading.
    await user.click(screen.getByRole('button', { name: 'Save income' }))
    await waitFor(() => {
      expect(createTransaction).toHaveBeenCalledTimes(1)
    })
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Save income' })).toBeEnabled()
    })
    expect(clientLogInfo).not.toHaveBeenCalled()
  })

  test('an invoice has no date, and says why', async () => {
    readReceipt.mockResolvedValue({
      ok: true,
      suggestion: { ...receipt, kind: 'invoice', date: null },
    })
    const { choose } = setup()
    await choose()

    await waitFor(() => {
      expect(amount()).toHaveValue('64.15')
    })
    expect(date()).toHaveValue('24/12/2026')
    expect(date()).toHaveAccessibleDescription(
      "An invoice doesn't show when it was paid. The entry's date is the day it was paid.",
    )
  })

  test('a receipt without a category says so', async () => {
    readReceipt.mockResolvedValue({
      ok: true,
      suggestion: { ...receipt, category: null },
    })
    const { choose } = setup()
    await choose()

    expect(
      await screen.findByText(
        "The category couldn't be told from the receipt.",
      ),
    ).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Annual repair' }),
    ).toHaveAttribute('aria-pressed', 'true')
  })

  test('saving a filled form logs how many fields were changed, counts only', async () => {
    readReceipt.mockResolvedValue({ ok: true, suggestion: receipt })
    createTransaction.mockResolvedValue({ ok: true, transactionId: 't1' })
    const { user, choose } = setup()
    await choose()
    await waitFor(() => {
      expect(amount()).toHaveValue('64.15')
    })
    await user.clear(amount())
    await user.type(amount(), '64.00')

    await user.click(screen.getByRole('button', { name: 'Save expense' }))

    await waitFor(() => {
      expect(clientLogInfo).toHaveBeenCalledWith('receipt_reading.reviewed', {
        kind: 'receipt',
        filled: 4,
        changed: 1,
      })
    })
  })
})

describe('What a receipt reading fills in', () => {
  test('An offer fills in nothing', async () => {
    await finishWith({
      ok: true,
      suggestion: {
        kind: 'other',
        amount: null,
        date: null,
        category: null,
        note: null,
      },
    })

    await waitFor(() => {
      expect(card()).toHaveTextContent(
        "The file doesn't look like a receipt or an invoice. Fill in the details yourself.",
      )
    })
    expect(amount()).toHaveValue('')
  })
})

describe('A housing charge invoice on the entry form', () => {
  test('A housing charge invoice is pointed to the documents', async () => {
    await finishWith({
      ok: true,
      suggestion: {
        kind: 'housing_charge',
        amount: null,
        date: null,
        category: null,
        note: null,
      },
    })

    await waitFor(() => {
      expect(card()).toHaveTextContent(
        "Housing charges are calculated from the flat's charge amounts and are not recorded as expenses.",
      )
    })
    expect(
      within(card()).getByRole('link', { name: "Add to the flat's documents" }),
    ).toBeVisible()
    expect(screen.getByText('kuitti.pdf')).toBeVisible()
  })
})

describe('Choosing whether receipts are read', () => {
  test('Turning receipt reading off', async () => {
    const { user, choose } = setup()

    await user.click(readingSwitch())
    await choose()

    expect(readingSwitch()).not.toBeChecked()
    expect(setReceiptReading).toHaveBeenCalledWith({ data: { on: false } })
    expect(readReceipt).not.toHaveBeenCalled()
    expect(screen.getByText('kuitti.pdf')).toBeInTheDocument()
  })

  test('Turning receipt reading on reads the chosen file', async () => {
    readReceipt.mockResolvedValue({ ok: true, suggestion: receipt })
    const finishStore = slowStore()
    const { user, choose } = setup(['k'], false)
    await choose()
    expect(readReceipt).not.toHaveBeenCalled()

    await user.click(readingSwitch())

    // The server refuses a reading until the choice is stored.
    await settle()
    expect(storedChoices()).toEqual([true])
    expect(readReceipt).not.toHaveBeenCalled()
    finishStore()

    await waitFor(() => {
      expect(amount()).toHaveValue('64.15')
    })
    // It has been read: off and on again doesn't use another page.
    await user.click(readingSwitch())
    await user.click(readingSwitch())
    expect(readReceipt).toHaveBeenCalledTimes(1)
    expect(screen.getAllByText('From the receipt')).not.toHaveLength(0)
  })

  test('a file chosen while the choice is being stored is read after it', async () => {
    readReceipt.mockResolvedValue({ ok: true, suggestion: receipt })
    const finishStore = slowStore()
    const { user, choose } = setup(['k'], false)
    await choose(pdf('eka.pdf'))
    await user.click(readingSwitch())

    await choose(pdf('toka.pdf'))
    await settle()
    expect(readReceipt).not.toHaveBeenCalled()
    finishStore()

    await waitFor(() => {
      expect(amount()).toHaveValue('64.15')
    })
    expect(readReceipt).toHaveBeenCalledTimes(1)
    const sent = readReceipt.mock.calls[0][0].data.get('receipt') as File
    expect(sent.name).toBe('toka.pdf')
  })

  test("Turning it on can't be stored", async () => {
    setReceiptReading.mockRejectedValue(new TypeError('Failed to fetch'))
    const { user, choose } = setup(['k'], false)
    await choose()

    await user.click(readingSwitch())

    expect(await screen.findByRole('alert')).toHaveTextContent(/connection/i)
    expect(readingSwitch()).not.toBeChecked()
    expect(card()).toBeEmptyDOMElement()
    await settle()
    expect(readReceipt).not.toHaveBeenCalled()
  })

  test('Turning the switch on and off quickly', async () => {
    const finishStore = slowStore()
    const { user, choose } = setup(['k'], false)
    await choose()

    await user.click(readingSwitch())
    await user.click(readingSwitch())
    await settle()
    // The second choice waits for the first, so they can't change places.
    expect(storedChoices()).toEqual([true])
    finishStore()

    await waitFor(() => {
      expect(storedChoices()).toEqual([true, false])
    })
    await settle()
    expect(readingSwitch()).not.toBeChecked()
    expect(readReceipt).not.toHaveBeenCalled()
  })

  test('off and on again reads a file whose reading failed', async () => {
    const { user } = await finishWith({
      ok: false,
      reason: 'reading_unavailable',
    })
    await waitFor(() => {
      expect(card()).toHaveTextContent(/couldn't be read/)
    })
    readReceipt.mockResolvedValue({ ok: true, suggestion: receipt })

    await user.click(readingSwitch())
    await user.click(readingSwitch())

    await waitFor(() => {
      expect(amount()).toHaveValue('64.15')
    })
    expect(readReceipt).toHaveBeenCalledTimes(2)
  })

  test("off and on after a refused save doesn't read a read file again", async () => {
    const { user } = await finishWith({ ok: true, suggestion: receipt })
    await waitFor(() => {
      expect(amount()).toHaveValue('64.15')
    })
    await user.clear(date())
    await user.type(date(), '31/12/2026')
    await user.click(screen.getByRole('button', { name: 'Save expense' }))
    await waitFor(() => {
      expect(date()).toBeInvalid()
    })
    expect(createTransaction).not.toHaveBeenCalled()

    await user.click(readingSwitch())
    await user.click(readingSwitch())
    await waitFor(() => {
      expect(storedChoices()).toEqual([false, true])
    })

    await settle()
    expect(readReceipt).toHaveBeenCalledTimes(1)
  })

  test('Turning it off while a receipt is read', async () => {
    const finish = slowReading()
    const { user, choose } = setup()
    await choose()

    await user.click(readingSwitch())
    finish({ ok: true, suggestion: receipt })

    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(amount()).toHaveValue('')
    expect(card()).toBeEmptyDOMElement()
    expect(screen.getByText('kuitti.pdf')).toBeInTheDocument()
  })

  test("A choice that can't be stored holds on the form", async () => {
    setReceiptReading.mockRejectedValue(new TypeError('Failed to fetch'))
    const { user, choose } = setup()

    await user.click(readingSwitch())

    expect(await screen.findByRole('alert')).toHaveTextContent(/connection/i)
    expect(readingSwitch()).not.toBeChecked()
    await choose()
    expect(readReceipt).not.toHaveBeenCalled()
  })
})

describe("When a receipt can't be read", () => {
  test('The provider fails', async () => {
    await finishWith({ ok: false, reason: 'reading_unavailable' })

    await waitFor(() => {
      expect(card()).toHaveTextContent(
        "The receipt couldn't be read right now. Fill in the details yourself.",
      )
    })
    expect(amount()).toHaveValue('')
    expect(screen.getByText('kuitti.pdf')).toBeVisible()
  })

  test("Today's readings are used up", async () => {
    const backAt = new Date(Date.now() + 3 * 3600_000).toISOString()
    await finishWith({
      ok: false,
      reason: 'reading_limit_reached',
      availableAt: backAt,
    })

    await waitFor(() => {
      expect(card()).toHaveTextContent(
        /Today's receipt readings are used up\. Receipts can be read again (today|tomorrow) at \d{1,2}\.\d{2}\./,
      )
    })
  })

  test('The time readings come back is told as today or tomorrow', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      readReceipt.mockResolvedValue({
        ok: false,
        reason: 'reading_limit_reached',
        // 08:00 in Finland on 5 January.
        availableAt: '2027-01-05T06:00:00.000Z',
      })
      const { choose } = setup()

      vi.setSystemTime('2027-01-04T13:00:00.000Z')
      await choose()
      await waitFor(() => {
        expect(card()).toHaveTextContent('again tomorrow at 8.00.')
      })

      vi.setSystemTime('2027-01-05T05:00:00.000Z')
      await choose(pdf('toinen.pdf'))
      await waitFor(() => {
        expect(card()).toHaveTextContent('again today at 8.00.')
      })
    } finally {
      vi.useRealTimers()
    }
  })

  test('A large PDF is attached without reading', async () => {
    const { choose } = setup()
    const large = pdf('iso.pdf')
    Object.defineProperty(large, 'size', { value: 3 * 1024 * 1024 })

    await choose(large)

    await waitFor(() => {
      expect(card()).toHaveTextContent(
        'The file is too large to be read. Fill in the details yourself.',
      )
    })
    expect(readReceipt).not.toHaveBeenCalled()
    expect(screen.getByText('iso.pdf')).toBeVisible()
  })

  test('Nothing was found', async () => {
    await finishWith({
      ok: true,
      suggestion: {
        kind: 'receipt',
        amount: null,
        date: null,
        category: null,
        note: null,
      },
    })

    await waitFor(() => {
      expect(card()).toHaveTextContent(
        'No details were found on the receipt. Fill them in yourself.',
      )
    })
  })

  test('A lost connection is not an error', async () => {
    // The real clientLog, which decides the level, with its request caught.
    const { clientLog, flushClientLog } =
      await vi.importActual<typeof import('#/lib/client-log')>(
        '#/lib/client-log',
      )
    clientLogError.mockImplementation((...args) => {
      clientLog.error(...(args as Parameters<typeof clientLog.error>))
    })
    const send = vi.fn<typeof fetch>(() =>
      Promise.resolve(new Response(null, { status: 204 })),
    )
    vi.stubGlobal('fetch', send)
    try {
      await finishWith(new TypeError('Failed to fetch'))

      await waitFor(() => {
        expect(card()).toHaveTextContent("couldn't be read right now")
      })
      flushClientLog()
      expect(send).toHaveBeenCalledTimes(1)
      expect(JSON.parse(send.mock.calls[0][1]?.body as string)).toMatchObject({
        events: [
          {
            level: 'warn',
            event: 'receipt_reading.failed',
            fields: { network: true },
          },
        ],
      })
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('Receipt reading comes with Kotivalo Plus', () => {
  test('A free user sees the Plus line', async () => {
    const { choose } = setup([])

    await choose()

    expect(
      screen.getByText(
        'Kotivalo Plus fills in the amount, date and category from the receipt.',
      ),
    ).toBeVisible()
    expect(readReceipt).not.toHaveBeenCalled()
    expect(amount()).toHaveValue('')
    expect(screen.getByText('kuitti.pdf')).toBeVisible()
    expect(screen.getAllByRole('status')).toHaveLength(1)
  })

  test('Reading turned off says nothing', () => {
    render(
      <TransactionForm
        flats={[flat]}
        initialFlatId="k"
        pickFlat={false}
        today="2026-12-24"
        onSaved={() => Promise.resolve()}
        onClose={vi.fn()}
      />,
    )

    expect(screen.queryByText(/fills in the amount/)).toBeNull()
    expect(screen.queryByText(/Mistral/)).toBeNull()
  })
})

describe('A refused change leads to a free account', () => {
  test('Choosing a receipt in the demo', async () => {
    // A server function's thrown Response is what the call rejects with.
    readReceipt.mockRejectedValue(
      new Response(null, {
        status: 403,
        headers: { 'x-demo-refused': 'ai' },
      }),
    )
    const { choose } = setup()

    await choose()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The demo sends nothing to AI',
    )
    expect(card()).not.toHaveTextContent("couldn't")
  })
})
