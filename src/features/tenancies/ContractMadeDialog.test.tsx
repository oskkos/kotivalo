import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { TenancyPeriods } from './month'
import type { Tenancy } from './tenancy.repository.server'
import { useTenancyActions } from './tenancy-actions'

// The tests' language is English. The dialog is opened as on the tenancy
// pages, through the actions they share.
const markContractMade = vi.fn<(input: { data: unknown }) => Promise<unknown>>()
const addDocument = vi.fn<(input: { data: FormData }) => Promise<unknown>>()
const invalidate = vi.fn(() => Promise.resolve())
vi.mock('./functions', () => ({
  markContractMade: (input: { data: unknown }) => markContractMade(input),
}))
vi.mock('#/features/documents/functions', () => ({
  addDocument: (input: { data: FormData }) => addDocument(input),
}))
vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ invalidate }),
}))

const sara: Tenancy & TenancyPeriods = {
  id: 't1',
  propertyId: 'flat',
  tenantName: 'Sara Niemi',
  tenantPhone: null,
  tenantEmail: null,
  tenants: [{ firstName: 'Sara', lastName: 'Niemi', phone: null, email: null }],
  contractType: 'open_ended',
  contractMade: null,
  validFrom: '2027-02-01',
  validTo: null,
  termEnd: null,
  dueDay: 1,
  noticeGivenBy: null,
  noticeDate: null,
  rent: [],
  rentExceptions: [],
  occupants: [],
  fees: [],
}

function Harness() {
  const { actions, dialogs, notice } = useTenancyActions(
    'flat',
    [sara],
    '2027-01-10',
  )
  return (
    <>
      {notice}
      {actions.contractMark?.(sara)}
      {dialogs}
    </>
  )
}

const date = () => screen.getByRole('textbox', { name: 'Contract made' })
const save = () => screen.getByRole('button', { name: 'Mark as made' })
const pdf = () =>
  new File(['%PDF-1.4'], 'vuokrasopimus_sara.pdf', { type: 'application/pdf' })

/** Opens the dialog and chooses the file, if any. */
async function open(file?: File) {
  // The file input's accept list would drop a file of another type.
  const user = userEvent.setup({ applyAccept: false })
  render(<Harness />)
  await user.click(
    screen.getByRole('button', { name: 'Mark the contract as made' }),
  )
  if (file) {
    await user.upload(
      screen.getByLabelText('Take a photo or choose a file'),
      file,
    )
  }
  return user
}

const closed = () =>
  waitFor(() => {
    expect(screen.queryByRole('dialog')).toBeNull()
  })

beforeEach(() => {
  markContractMade.mockReset()
  addDocument.mockReset()
  invalidate.mockClear()
})

describe("Marking a tenancy's contract made", () => {
  test('Marking the contract made', async () => {
    markContractMade.mockResolvedValue({ ok: true })
    const user = await open()
    expect(date()).toHaveValue('10/01/2027')
    await user.click(save())
    await closed()
    expect(markContractMade).toHaveBeenCalledWith({
      data: {
        propertyId: 'flat',
        tenancyId: 't1',
        contractMade: '10/01/2027',
      },
    })
    expect(addDocument).not.toHaveBeenCalled()
    expect(invalidate).toHaveBeenCalled()
    expect(screen.queryByText('The lease was not saved')).toBeNull()
  })

  test('Marking the contract made with the signed lease', async () => {
    markContractMade.mockResolvedValue({ ok: true })
    addDocument.mockResolvedValue({ ok: true, documentId: 'd1' })
    const user = await open(pdf())
    await user.clear(date())
    await user.type(date(), '08/01/2027')
    await user.click(save())
    await closed()
    const { data } = addDocument.mock.calls[0][0]
    expect(data.get('kind')).toBe('lease')
    expect(data.get('tenancyId')).toBe('t1')
    expect(data.get('name')).toBe('Lease Sara Niemi')
    expect(data.get('date')).toBe('08/01/2027')
  })

  test("The contract can't be marked made in the future", async () => {
    markContractMade.mockResolvedValue({
      ok: false,
      reason: 'tenancy_contract_made_in_future',
    })
    const user = await open(pdf())
    await user.clear(date())
    await user.type(date(), '11/01/2027')
    await user.click(save())
    await waitFor(() => {
      expect(date()).toHaveAttribute('aria-invalid', 'true')
    })
    expect(addDocument).not.toHaveBeenCalled()
  })

  test("A contract already made can't be marked again", async () => {
    markContractMade.mockResolvedValue({
      ok: false,
      reason: 'tenancy_contract_already_made',
    })
    const user = await open(pdf())
    await user.click(save())
    expect(
      await screen.findByText('The contract is already marked as made'),
    ).toBeVisible()
    expect(addDocument).not.toHaveBeenCalled()
  })

  test("A file that can't be used stops the mark", async () => {
    const user = await open(new File(['x'], 'sopimus.docx', { type: 'a/docx' }))
    await user.click(save())
    expect(
      await screen.findByText(
        /must be an image \(JPEG, PNG or WebP\) or a PDF/,
      ),
    ).toBeVisible()
    expect(markContractMade).not.toHaveBeenCalled()
    expect(addDocument).not.toHaveBeenCalled()
  })

  test("The mark stays when the lease isn't stored", async () => {
    markContractMade.mockResolvedValue({ ok: true })
    addDocument.mockResolvedValue({ ok: false, reason: 'storage_quota_full' })
    const user = await open(pdf())
    await user.click(save())
    await closed()
    expect(
      screen.getByText(/The contract was marked as made, but the lease/),
    ).toBeVisible()
    expect(screen.getByText(/storage/i)).toBeVisible()
    expect(markContractMade).toHaveBeenCalledTimes(1)
  })
})
