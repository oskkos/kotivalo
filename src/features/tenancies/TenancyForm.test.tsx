import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { Period } from '#/features/recurring-amounts/periods'
import type { FeeOfTenancy } from './fees'
import type { Tenancy } from './tenancy.repository.server'
import { previousTenancy, TenancyForm } from './TenancyForm'
import { tenantNamed } from '#/test/tenants'

// The tests' language is English, so the form is in English.
const createTenancy = vi.fn<(input: { data: unknown }) => Promise<unknown>>()
const updateTenancy = vi.fn<(input: { data: unknown }) => Promise<unknown>>()
const addDocument = vi.fn<(input: { data: FormData }) => Promise<unknown>>()
vi.mock('#/features/documents/functions', () => ({
  addDocument: (input: { data: FormData }) => addDocument(input),
}))
vi.mock('./functions', () => ({
  createTenancy: (input: { data: unknown }) => createTenancy(input),
  updateTenancy: (input: { data: unknown }) => updateTenancy(input),
}))

const aino: Tenancy = {
  id: 't1',
  propertyId: 'flat',
  tenants: [
    {
      firstName: 'Aino',
      lastName: 'Koski',
      phone: '040 123 4567',
      email: null,
    },
  ],
  contractType: 'open_ended',
  contractMade: '2025-02-12',
  validFrom: '2025-03-01',
  validTo: null,
  termEnd: null,
  dueDay: 5,
  noticeGivenBy: null,
  noticeDate: null,
}

const ainoRents = {
  t1: [
    { validFrom: '2025-03-01', validTo: '2026-02-28', value: 85000 },
    { validFrom: '2026-03-01', validTo: null, value: 89000 },
  ],
}

function setup(
  editing?: Tenancy,
  tenancies: Tenancy[] = [],
  tenancyRents: Record<string, Period<number>[]> = {},
  tenancyFees: Record<string, FeeOfTenancy[]> = {},
) {
  const user = userEvent.setup()
  const onSaved = vi.fn(() => Promise.resolve())
  render(
    <TenancyForm
      propertyId="flat"
      address="Kuusikuja 3 B 12"
      editing={editing}
      version={editing ? 1735689600000 : undefined}
      tenancies={tenancies.map((t) => ({
        ...t,
        rent: tenancyRents[t.id] ?? [],
        rentExceptions: [],
        occupants: [],
        fees: tenancyFees[t.id] ?? [],
      }))}
      today="2026-11-22"
      onSaved={onSaved}
      onClose={vi.fn()}
    />,
  )
  return { user, onSaved }
}

const box = (name: string) => screen.getByRole('textbox', { name })
const pressed = (name: string) =>
  screen.getByRole('button', { name }).getAttribute('aria-pressed') === 'true'

beforeEach(() => {
  createTenancy.mockReset()
  updateTenancy.mockReset()
  addDocument.mockReset()
})

describe('Adding a tenant', () => {
  test('Contract made defaults to the start date', async () => {
    const { user } = setup()
    await user.type(box('Starts'), '01/11/2026')
    expect(pressed('Made')).toBe(true)
    expect(box('Contract made')).toHaveValue('01/11/2026')
  })

  test('A coming tenancy defaults to a contract not made', async () => {
    const { user } = setup()
    await user.type(box('Starts'), '01/02/2027')
    expect(pressed('Not yet')).toBe(true)
    expect(screen.queryByRole('textbox', { name: 'Contract made' })).toBeNull()
  })

  test("Today's start defaults to a contract made", async () => {
    const { user } = setup()
    await user.type(box('Starts'), '22/11/2026')
    expect(pressed('Made')).toBe(true)
    expect(box('Contract made')).toHaveValue('22/11/2026')
  })

  test("The owner's choice stays when the start changes", async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Made' }))
    await user.type(box('Contract made'), '20/11/2026')
    await user.type(box('Starts'), '01/02/2027')
    expect(pressed('Made')).toBe(true)
    expect(box('Contract made')).toHaveValue('20/11/2026')
  })

  test('A typed contract date or a lease keeps the contract made', async () => {
    const { user } = setup()
    await user.type(box('Starts'), '01/11/2026')
    await user.clear(box('Contract made'))
    await user.type(box('Contract made'), '20/10/2026')
    await user.clear(box('Starts'))
    await user.type(box('Starts'), '01/02/2027')
    expect(pressed('Made')).toBe(true)
    expect(box('Contract made')).toHaveValue('20/10/2026')
  })

  test('a chosen lease keeps the contract made when the start changes', async () => {
    const { user } = setup()
    await user.type(box('Starts'), '01/11/2026')
    await user.upload(
      screen.getByLabelText('Take a photo or choose a file'),
      new File(['%PDF-1.4'], 'sopimus.pdf', { type: 'application/pdf' }),
    )
    await user.clear(box('Starts'))
    await user.type(box('Starts'), '01/02/2027')
    expect(pressed('Made')).toBe(true)
    expect(screen.getByText('sopimus.pdf')).toBeVisible()
  })

  test('only visiting the contract date is not a choice', async () => {
    const { user } = setup()
    await user.type(box('Starts'), '01/11/2026')
    await user.click(box('Contract made'))
    await user.clear(box('Starts'))
    await user.type(box('Starts'), '01/02/2027')
    expect(pressed('Not yet')).toBe(true)
  })
})

describe('Correcting a tenancy', () => {
  test('The correction form shows the contract not made', () => {
    setup({ ...aino, contractMade: null })
    expect(pressed('Not yet')).toBe(true)
    expect(screen.queryByRole('textbox', { name: 'Contract made' })).toBeNull()
  })

  test('The correction form shows the contract made and its date', () => {
    setup(aino)
    expect(pressed('Made')).toBe(true)
    expect(box('Contract made')).toHaveValue('12/02/2025')
  })

  test("The correction form doesn't follow the start", async () => {
    const { user } = setup({ ...aino, contractMade: null })
    await user.clear(box('Starts'))
    await user.type(box('Starts'), '01/11/2025')
    expect(pressed('Not yet')).toBe(true)
  })
})

describe('The rent of a new tenancy', () => {
  const ending: Tenancy = {
    ...aino,
    validTo: '2026-12-31',
    noticeGivenBy: 'tenant',
    noticeDate: '2026-11-22',
  }

  test("The form suggests the previous tenancy's rent", async () => {
    const { user } = setup(undefined, [ending], ainoRents)
    expect(box('Monthly rent (€)')).toHaveValue('890.00')
    await user.type(box('Starts'), '01/01/2027')
    expect(box('Monthly rent (€)')).toHaveValue('890.00')
  })

  test("The first tenancy's rent field is empty", () => {
    setup()
    expect(box('Monthly rent (€)')).toHaveValue('')
  })

  test('The rent is required', async () => {
    const { user } = setup()
    await user.type(box('First name'), 'Mikko')
    await user.type(box('Last name'), 'Lehtinen')
    await user.type(box('Starts'), '01/01/2027')
    await user.type(box('Due day'), '5')
    await user.click(screen.getByRole('button', { name: 'Save tenant' }))
    expect(
      await screen.findByText(
        'Enter the amount in euros, for example 214 or 214.50.',
      ),
    ).toBeVisible()
    expect(createTenancy).not.toHaveBeenCalled()
  })

  test('an earlier start suggests the tenancy before it', async () => {
    const pekka: Tenancy = {
      ...aino,
      id: 't0',
      tenants: [tenantNamed('Pekka Virtanen')],
      validFrom: '2023-06-01',
      validTo: '2025-02-28',
    }
    const { user } = setup(undefined, [ending, pekka], {
      ...ainoRents,
      t0: [{ validFrom: '2023-06-01', validTo: null, value: 82000 }],
    })
    await user.type(box('Starts'), '01/03/2024')
    expect(box('Monthly rent (€)')).toHaveValue('820.00')
  })
})

describe('tenancy form', () => {
  test('saves a new tenant and sends the fields as typed', async () => {
    createTenancy.mockResolvedValue({ ok: true, tenancyId: 't2' })
    const { user, onSaved } = setup()
    await user.type(box('First name'), 'Mikko')
    await user.type(box('Last name'), 'Lehtinen')
    await user.click(screen.getByRole('button', { name: 'Fixed-term' }))
    await user.type(box('Starts'), '01/01/2027')
    await user.type(box('Ends'), '31/12/2027')
    await user.click(screen.getByRole('button', { name: 'Made' }))
    await user.type(box('Monthly rent (€)'), '910')
    await user.clear(box('Occupants'))
    await user.type(box('Occupants'), '2')
    await user.type(box('Due day'), '5')
    await user.click(screen.getByRole('button', { name: 'Save tenant' }))
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalled()
    })
    expect(createTenancy).toHaveBeenCalledWith({
      data: {
        propertyId: 'flat',
        tenants: [
          { firstName: 'Mikko', lastName: 'Lehtinen', phone: '', email: '' },
        ],
        contractType: 'fixed_term',
        contractMade: '01/01/2027',
        contractState: 'made',
        validFrom: '01/01/2027',
        termEnd: '31/12/2027',
        rent: '910',
        occupants: '2',
        copyFeeIds: [],
        dueDay: '5',
        deposit: '',
      },
    })
  })

  test('the occupants default to one and show only when adding', () => {
    setup()
    expect(box('Occupants')).toHaveValue('1')
  })

  test("the server's reason for the occupants shows under the field", async () => {
    createTenancy.mockResolvedValue({ ok: false, reason: 'occupants_invalid' })
    const { user } = setup()
    await user.type(box('First name'), 'Mikko')
    await user.type(box('Last name'), 'Lehtinen')
    await user.type(box('Starts'), '01/12/2026')
    await user.type(box('Monthly rent (€)'), '890')
    await user.type(box('Due day'), '5')
    await user.click(screen.getByRole('button', { name: 'Save tenant' }))
    expect(
      await screen.findByText(
        'Enter the number of occupants as a whole number from 1 to 20.',
      ),
    ).toBeVisible()
  })

  test('the end date shows only for a fixed term', async () => {
    const { user } = setup()
    expect(screen.queryByRole('textbox', { name: 'Ends' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Fixed-term' }))
    expect(box('Ends')).toBeVisible()
  })

  test("a server's field reason shows under its field", async () => {
    createTenancy.mockResolvedValue({ ok: false, reason: 'tenancy_overlaps' })
    const { user } = setup()
    await user.type(box('First name'), 'Mikko')
    await user.type(box('Last name'), 'Lehtinen')
    await user.type(box('Starts'), '01/12/2026')
    await user.type(box('Monthly rent (€)'), '890')
    await user.type(box('Due day'), '5')
    await user.click(screen.getByRole('button', { name: 'Save tenant' }))
    expect(
      await screen.findByText(
        'The tenancy overlaps another tenancy. Check the start and end dates.',
      ),
    ).toBeVisible()
  })

  test('an empty name is refused before sending', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Save tenant' }))
    expect(
      await screen.findByText("Enter the tenant's first name."),
    ).toBeVisible()
    expect(createTenancy).not.toHaveBeenCalled()
  })

  test('a correction of a tenancy changed meanwhile says so', async () => {
    updateTenancy.mockResolvedValue({ ok: false, reason: 'tenancy_changed' })
    const { user, onSaved } = setup(aino)
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('The tenancy has changed')).toBeVisible()
    expect(onSaved).not.toHaveBeenCalled()
  })

  test('correcting starts from the tenancy and has no rent', async () => {
    updateTenancy.mockResolvedValue({ ok: true })
    const { user, onSaved } = setup(aino)
    expect(screen.getByRole('heading', { name: 'Edit tenancy' })).toBeVisible()
    expect(box('First name')).toHaveValue('Aino')
    expect(box('Last name')).toHaveValue('Koski')
    expect(box('Contract made')).toHaveValue('12/02/2025')
    expect(
      screen.queryByRole('textbox', { name: 'Monthly rent (€)' }),
    ).toBeNull()
    await user.clear(box('Phone'))
    await user.type(box('Phone'), '040 765 4321')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalled()
    })
    expect(updateTenancy).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenancyId: 't1',
        version: 1735689600000,
        tenants: [
          {
            firstName: 'Aino',
            lastName: 'Koski',
            phone: '040 765 4321',
            email: '',
          },
        ],
        contractMade: '12/02/2025',
        contractState: 'made',
      }) as unknown,
    })
  })
})

describe('the previous tenancy in the new tenant form', () => {
  const ending = {
    ...aino,
    validTo: '2026-12-31',
    noticeGivenBy: 'tenant' as const,
  }
  const mikko: Tenancy = {
    ...aino,
    id: 't2',
    tenants: [tenantNamed('Mikko Lehtinen')],
    contractType: 'fixed_term',
    validFrom: '2027-01-01',
    termEnd: '2027-06-30',
    validTo: '2027-06-30',
  }
  // Newest first, as the page loads them.
  const flat = [mikko, ending]
  const today = '2026-11-22'

  test('is the latest tenancy ending before the start entered', () => {
    expect(
      previousTenancy(flat, '2027-07-01', today)?.tenants[0].firstName,
    ).toBe('Mikko')
    expect(
      previousTenancy(flat, '2027-01-01', today)?.tenants[0].firstName,
    ).toBe('Aino')
  })

  test('is the latest tenancy before a start is entered', () => {
    expect(previousTenancy(flat, undefined, today)?.tenants[0].firstName).toBe(
      'Mikko',
    )
  })

  test('is none once it has ended, or for an earlier tenancy', () => {
    expect(previousTenancy(flat, '2027-07-01', '2027-07-01')).toBeUndefined()
    expect(previousTenancy(flat, '2024-01-01', today)).toBeUndefined()
    expect(previousTenancy([aino], undefined, today)).toBeUndefined()
  })
})

describe('an earlier tenancy in the new tenant form', () => {
  test('records the ending with the suggested last day', async () => {
    createTenancy.mockResolvedValue({ ok: true, tenancyId: 't3' })
    const { user, onSaved } = setup(undefined, [])
    expect(
      screen.queryByRole('checkbox', { name: /Notice has already been given/ }),
    ).toBeNull()
    await user.type(box('First name'), 'Pekka')
    await user.type(box('Last name'), 'Virtanen')
    await user.type(box('Starts'), '01/06/2023')
    await user.type(box('Monthly rent (€)'), '850')
    await user.type(box('Due day'), '5')
    await user.click(
      screen.getByRole('checkbox', { name: /Notice has already been given/ }),
    )
    await user.type(box('Notice date'), '20/01/2025')
    // The tenant's notice: the last day of the following month.
    expect(box('Last day of the tenancy')).toHaveValue('28/02/2025')
    await user.click(screen.getByRole('button', { name: 'Save tenant' }))
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalled()
    })
    expect(createTenancy).toHaveBeenCalledWith({
      data: expect.objectContaining({
        validFrom: '01/06/2023',
        ending: {
          noticeGivenBy: 'tenant',
          noticeDate: '20/01/2025',
          lastDay: '28/02/2025',
        },
      }) as unknown,
    })
  })

  test("shows the server's reason under the last day", async () => {
    createTenancy.mockResolvedValue({
      ok: false,
      reason: 'tenancy_end_before_notice_period',
    })
    const { user } = setup(undefined, [])
    await user.type(box('First name'), 'Pekka')
    await user.type(box('Last name'), 'Virtanen')
    await user.type(box('Starts'), '01/06/2023')
    await user.type(box('Monthly rent (€)'), '850')
    await user.type(box('Due day'), '5')
    await user.click(
      screen.getByRole('checkbox', { name: /Notice has already been given/ }),
    )
    await user.click(screen.getByRole('button', { name: 'Landlord' }))
    await user.type(box('Notice date'), '10/01/2025')
    await user.clear(box('Last day of the tenancy'))
    await user.type(box('Last day of the tenancy'), '28/02/2025')
    await user.click(screen.getByRole('button', { name: 'Save tenant' }))
    expect(
      await screen.findByText(/landlord's notice period ends later/i),
    ).toBeInTheDocument()
  })
})

describe('Occupants and fees of a new tenancy', () => {
  const ending: Tenancy = {
    ...aino,
    validTo: '2026-12-31',
    noticeGivenBy: 'tenant',
    noticeDate: '2026-11-22',
  }
  const fees: Record<string, FeeOfTenancy[]> = {
    t1: [
      {
        id: 'water',
        kind: 'water',
        basis: 'per_occupant',
        description: null,
        amounts: [{ validFrom: '2025-03-01', validTo: null, value: 2200 }],
      },
      {
        id: 'parking',
        kind: 'parking',
        basis: 'fixed',
        description: null,
        amounts: [{ validFrom: '2025-03-01', validTo: null, value: 1500 }],
      },
    ],
  }

  test("The previous tenancy's fees are offered unchecked", async () => {
    const { user } = setup(undefined, [ending], ainoRents, fees)
    await user.type(box('Starts'), '01/01/2027')
    const water = screen.getByRole('checkbox', {
      name: 'Water charge · €22.00/occupant',
    })
    const parking = screen.getByRole('checkbox', {
      name: 'Parking space · €15.00',
    })
    expect(water).not.toBeChecked()
    expect(parking).not.toBeChecked()
  })

  test('A checked fee is copied to the new tenancy', async () => {
    createTenancy.mockResolvedValue({ ok: true, tenancyId: 't2' })
    const { user, onSaved } = setup(undefined, [ending], ainoRents, fees)
    await user.type(box('First name'), 'Mikko')
    await user.type(box('Last name'), 'Lehtinen')
    await user.type(box('Starts'), '01/01/2027')
    await user.clear(box('Monthly rent (€)'))
    await user.type(box('Monthly rent (€)'), '890')
    await user.type(box('Due day'), '5')
    await user.click(
      screen.getByRole('checkbox', { name: 'Water charge · €22.00/occupant' }),
    )
    expect(screen.getByRole('status')).toHaveTextContent('€912.00')
    await user.click(screen.getByRole('button', { name: 'Save tenant' }))
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalled()
    })
    expect(createTenancy.mock.calls[0]?.[0].data).toMatchObject({
      copyFeeIds: ['water'],
      occupants: '1',
    })
  })

  test('The occupants follow the number of tenants', async () => {
    const { user } = setup()
    await user.click(
      screen.getByRole('button', { name: 'Add a second tenant' }),
    )
    expect(box('Occupants')).toHaveValue('2')
    // Only visiting the field is not a choice.
    await user.click(box('Occupants'))
    await user.click(screen.getByRole('button', { name: 'Remove tenant 2' }))
    expect(box('Occupants')).toHaveValue('1')
  })

  test("The owner's number of occupants stays", async () => {
    const { user } = setup()
    await user.clear(box('Occupants'))
    await user.type(box('Occupants'), '3')
    await user.click(
      screen.getByRole('button', { name: 'Add a second tenant' }),
    )
    expect(box('Occupants')).toHaveValue('3')
  })

  test('No fees are offered for the first tenancy', () => {
    setup()
    expect(box('Occupants')).toHaveValue('1')
    expect(screen.queryByRole('checkbox', { name: /€/ })).toBeNull()
  })
})

describe("A tenancy's deposit", () => {
  test("A deposit over three months' rent is warned about", async () => {
    const { user } = setup(undefined, [], {})
    await user.type(box('Monthly rent (€)'), '890')
    await user.type(box('Deposit €'), '3000')
    expect(
      screen.getByText(
        /at most three months' rent, which is €2,670.00. The deposit is still saved/,
      ),
    ).toBeVisible()
  })

  test('a deposit within the limit shows only the hint', async () => {
    const { user } = setup()
    await user.type(box('Monthly rent (€)'), '890')
    await user.type(box('Deposit €'), '1780')
    expect(screen.queryByText(/at most three months/)).toBeNull()
    expect(screen.getByText(/A deposit is not rental income/)).toBeVisible()
  })

  test('the corrected tenancy uses the rent on its start day', () => {
    const withDeposit: Tenancy = { ...aino, deposit: 300000 }
    render(
      <TenancyForm
        propertyId="flat"
        address="Kuusikuja 3 B 12"
        editing={withDeposit}
        startRent={85000}
        onSaved={vi.fn(() => Promise.resolve())}
        onClose={vi.fn()}
      />,
    )
    expect(box('Deposit €')).toHaveValue('3000.00')
    expect(screen.getByText(/which is €2,550.00/)).toBeVisible()
  })

  test('An invalid deposit is refused', async () => {
    const { user } = setup()
    await user.type(box('First name'), 'Mikko')
    await user.type(box('Last name'), 'Lehtinen')
    await user.type(box('Starts'), '01/01/2027')
    await user.type(box('Monthly rent (€)'), '890')
    await user.type(box('Due day'), '5')
    await user.type(box('Deposit €'), '0')
    await user.click(screen.getByRole('button', { name: 'Save tenant' }))
    expect(await screen.findByText(/Enter the deposit in euros/)).toBeVisible()
    expect(createTenancy).not.toHaveBeenCalled()
  })

  test('the deposit is sent as typed', async () => {
    createTenancy.mockResolvedValue({ ok: true, tenancyId: 't9' })
    const { user } = setup()
    await user.type(box('First name'), 'Mikko')
    await user.type(box('Last name'), 'Lehtinen')
    await user.type(box('Starts'), '01/01/2027')
    await user.type(box('Monthly rent (€)'), '890')
    await user.type(box('Due day'), '5')
    await user.type(box('Deposit €'), '1780')
    await user.click(screen.getByRole('button', { name: 'Save tenant' }))
    await waitFor(() => {
      expect(createTenancy).toHaveBeenCalledWith({
        data: expect.objectContaining({ deposit: '1780' }) as unknown,
      })
    })
  })
})

describe('Attaching the lease on the new tenant form', () => {
  const pdf = () =>
    new File(['%PDF-1.4'], 'vuokrasopimus_aino.pdf', {
      type: 'application/pdf',
    })

  /** Fills in the required fields of a new tenant and chooses the file. */
  async function fillAino(
    user: ReturnType<typeof userEvent.setup>,
    file?: File,
  ) {
    await user.type(box('First name'), 'Aino')
    await user.type(box('Last name'), 'Koski')
    await user.type(box('Starts'), '01/03/2025')
    await user.clear(box('Contract made'))
    await user.type(box('Contract made'), '12/02/2025')
    await user.type(box('Monthly rent (€)'), '890')
    await user.type(box('Due day'), '5')
    if (file) {
      // The file input's accept list would drop a file of another type.
      await userEvent
        .setup({ applyAccept: false })
        .upload(screen.getByLabelText('Take a photo or choose a file'), file)
    }
    await user.click(screen.getByRole('button', { name: 'Save tenant' }))
  }

  test('The lease section warns about the personal identity code', () => {
    setup()
    expect(screen.getByRole('heading', { name: 'Lease' })).toBeVisible()
    expect(screen.getByText(/usually contains the tenant/i)).toBeVisible()
  })

  test('Attaching the lease to a new tenant', async () => {
    createTenancy.mockResolvedValue({ ok: true, tenancyId: 't2' })
    addDocument.mockResolvedValue({ ok: true, documentId: 'd1' })
    const { user, onSaved } = setup()
    await fillAino(user, pdf())
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith(undefined)
    })
    expect(addDocument).toHaveBeenCalledTimes(1)
    const data = addDocument.mock.calls[0]?.[0].data
    expect(data.get('propertyId')).toBe('flat')
    expect(data.get('kind')).toBe('lease')
    expect(data.get('tenancyId')).toBe('t2')
    expect(data.get('name')).toBe('Lease Aino Koski')
    expect(data.get('date')).toBe('12/02/2025')
    expect((data.get('file') as File).name).toBe('vuokrasopimus_aino.pdf')
  })

  test('The lease is dated on the start when contract made is untouched', async () => {
    createTenancy.mockResolvedValue({ ok: true, tenancyId: 't2' })
    addDocument.mockResolvedValue({ ok: true, documentId: 'd1' })
    const { user, onSaved } = setup()
    await user.type(box('First name'), 'Aino')
    await user.type(box('Last name'), 'Koski')
    await user.type(box('Starts'), '01/03/2025')
    await user.type(box('Monthly rent (€)'), '890')
    await user.type(box('Due day'), '5')
    await user.upload(
      screen.getByLabelText('Take a photo or choose a file'),
      pdf(),
    )
    await user.click(screen.getByRole('button', { name: 'Save tenant' }))
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalled()
    })
    expect(addDocument.mock.calls[0]?.[0].data.get('date')).toBe('01/03/2025')
  })

  test('A new tenant without a lease', async () => {
    createTenancy.mockResolvedValue({ ok: true, tenancyId: 't2' })
    const { user, onSaved } = setup()
    await fillAino(user)
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith(undefined)
    })
    expect(addDocument).not.toHaveBeenCalled()
  })

  test("A file that can't be used stops the save", async () => {
    const { user, onSaved } = setup()
    await fillAino(
      user,
      new File(['x'], 'sopimus.docx', {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    )
    expect(
      await screen.findByText(
        /must be an image \(JPEG, PNG or WebP\) or a PDF/,
      ),
    ).toBeVisible()
    expect(createTenancy).not.toHaveBeenCalled()
    expect(addDocument).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
  })

  test("The tenancy stays when the lease isn't stored", async () => {
    createTenancy.mockResolvedValue({ ok: true, tenancyId: 't2' })
    addDocument.mockResolvedValue({ ok: false, reason: 'storage_quota_full' })
    const { user, onSaved } = setup()
    await fillAino(user, pdf())
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith('storage_quota_full')
    })
    expect(createTenancy).toHaveBeenCalledTimes(1)
  })

  test('A lease that failed with an error is reported as a failure, not lost', async () => {
    createTenancy.mockResolvedValue({ ok: true, tenancyId: 't2' })
    addDocument.mockRejectedValue(new Error('boom'))
    const { user, onSaved } = setup()
    await fillAino(user, pdf())
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith('unexpected')
    })
  })

  test('No lease section for a contract not made', async () => {
    const { user } = setup()
    expect(screen.getByRole('heading', { name: 'Lease' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Not yet' }))
    expect(screen.queryByRole('heading', { name: 'Lease' })).toBeNull()
  })

  test('A lease chosen before Ei vielä is not stored', async () => {
    createTenancy.mockResolvedValue({ ok: true, tenancyId: 't2' })
    const { user, onSaved } = setup()
    await user.type(box('First name'), 'Sara')
    await user.type(box('Last name'), 'Niemi')
    await user.type(box('Starts'), '01/02/2027')
    await user.click(screen.getByRole('button', { name: 'Made' }))
    await user.upload(
      screen.getByLabelText('Take a photo or choose a file'),
      pdf(),
    )
    await user.click(screen.getByRole('button', { name: 'Not yet' }))
    await user.type(box('Monthly rent (€)'), '780')
    await user.type(box('Due day'), '1')
    await user.click(screen.getByRole('button', { name: 'Save tenant' }))
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith(undefined)
    })
    expect(createTenancy).toHaveBeenCalledWith({
      data: expect.objectContaining({ contractState: 'not_made' }) as unknown,
    })
    expect(addDocument).not.toHaveBeenCalled()
  })

  test('Correcting a tenancy has no lease section', () => {
    setup(aino)
    expect(screen.queryByRole('heading', { name: 'Lease' })).toBeNull()
  })
})

describe('The tenants of a tenancy', () => {
  const removeNote = /Remove a tenant only if they were added by mistake/
  const couple: Tenancy = {
    ...aino,
    tenants: [tenantNamed('Aino Koski'), tenantNamed('Mikko Lehtinen')],
  }
  const group = (name: string) => within(screen.getByRole('group', { name }))

  test("The only tenant can't be removed", () => {
    setup(aino)
    expect(screen.getByRole('group', { name: 'Tenant' })).toBeVisible()
    expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull()
    expect(screen.queryByText(removeNote)).toBeNull()
  })

  test('At most six tenants', async () => {
    const { user } = setup()
    await user.click(
      screen.getByRole('button', { name: 'Add a second tenant' }),
    )
    for (let n = 3; n <= 6; n++) {
      await user.click(
        screen.getByRole('button', { name: 'Add another tenant' }),
      )
    }
    expect(screen.getByRole('group', { name: 'Tenant 6' })).toBeVisible()
    expect(
      screen.queryByRole('button', { name: /^Add (a second|another) tenant$/ }),
    ).toBeNull()
  })

  test('the fields of an added tenant take the focus', async () => {
    const { user } = setup()
    await user.click(
      screen.getByRole('button', { name: 'Add a second tenant' }),
    )
    expect(
      group('Tenant 2').getByRole('textbox', { name: 'First name' }),
    ).toHaveFocus()
  })

  test('removing the first tenant makes the next one the first', async () => {
    updateTenancy.mockResolvedValue({ ok: true })
    const { user, onSaved } = setup(couple)
    expect(screen.getByText(removeNote)).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Remove tenant 1' }))
    expect(box('First name')).toHaveValue('Mikko')
    expect(screen.queryByText(removeNote)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalled()
    })
    expect(updateTenancy).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenants: [
          { firstName: 'Mikko', lastName: 'Lehtinen', phone: '', email: '' },
        ],
      }) as unknown,
    })
  })

  test('a reason shows on the tenant it is about', async () => {
    const { user } = setup(couple)
    const second = group('Tenant 2')
    await user.clear(second.getByRole('textbox', { name: 'First name' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(
      await second.findByText("Enter the tenant's first name."),
    ).toBeVisible()
    expect(
      group('Tenant 1').queryByText("Enter the tenant's first name."),
    ).toBeNull()
    expect(updateTenancy).not.toHaveBeenCalled()
  })

  test('a too long full name is told under the last name', async () => {
    const { user } = setup({
      ...aino,
      tenants: [tenantNamed(`${'a'.repeat(60)} ${'b'.repeat(40)}`)],
    })
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(
      await screen.findByText(
        'The name is too long. Use at most 100 characters.',
      ),
    ).toBeVisible()
    expect(box('Last name')).toBeInvalid()
    expect(box('First name')).toBeValid()
    expect(updateTenancy).not.toHaveBeenCalled()
  })
})
