// Tenancies from Playwright, through the app's own form. The app is in
// English (the tests' language).
import { expect, type Locator, type Page } from '@playwright/test'
import { waitForHydration } from './sign-in'

/**
 * The Tenancy page's address, or a tenancy's own page's: where a form for a
 * tenancy returns to (not the new tenant form).
 */
export const TENANCY_PAGE = /\/tenancy(\/(?!new$)[^/]+)?$/

/** One tenant: the name is divided into first and last at its first space. */
export interface TenantPerson {
  name: string
  phone?: string
  email?: string
}

export interface TenantDetails extends TenantPerson {
  /** The tenancy's other tenants, added after the first. */
  others?: TenantPerson[]
  /** Fixed-term when given, as typed. */
  termEnd?: string
  /** As typed (dd/mm/yyyy). */
  start: string
  /**
   * As typed, with the choice set to *Made*. Without it, and without a
   * `lease`, the form's defaults stand: not made for a start after today.
   */
  contractMade?: string
  /** Chooses *Not yet*, whatever the start. */
  contractNotMade?: boolean
  /** As typed; the suggested rent otherwise, or 890 € without one. */
  rent?: string
  dueDay?: string
  /** As typed; the form's default (1) otherwise. */
  occupants?: string
  /** The deposit as typed; none otherwise. */
  deposit?: string
  /** The previous tenancy's fees to continue, by their checkbox's name. */
  keepFees?: (string | RegExp)[]
  /** The signed lease attached in the same form. */
  lease?: { name: string; mimeType: string; buffer: Buffer }
  /** An earlier tenancy's ending, recorded in the same form. */
  ending?: {
    /** The way's button, e.g. 'Tenant'; the first way otherwise. */
    by?: string
    /** As typed. */
    noticeDate: string
    /** As typed; the suggested last day otherwise. */
    lastDay?: string
  }
}

async function fillPerson(group: Locator, person: TenantPerson) {
  const [first = '', ...rest] = person.name.split(' ')
  await group.getByRole('textbox', { name: 'First name' }).fill(first)
  await group.getByRole('textbox', { name: 'Last name' }).fill(rest.join(' '))
  if (person.phone !== undefined) {
    await group.getByRole('textbox', { name: 'Phone' }).fill(person.phone)
  }
  if (person.email !== undefined) {
    await group.getByRole('textbox', { name: 'Email' }).fill(person.email)
  }
}

/** Adds one more tenant on the open new tenant or correction form. */
export async function addPerson(page: Page, person: TenantPerson) {
  await page
    .getByRole('button', { name: /^Add (a second|another) tenant$/ })
    .click()
  await fillPerson(
    page.getByRole('group', { name: /^Tenant \d$/ }).last(),
    person,
  )
}

/** Fills in the new tenant form without saving it. */
export async function fillTenant(
  page: Page,
  flatId: string,
  tenant: TenantDetails,
) {
  await page.goto(`/properties/${flatId}/tenancy/new`)
  await waitForHydration(page)
  await fillPerson(
    page.getByRole('group', { name: 'Tenant', exact: true }),
    tenant,
  )
  for (const other of tenant.others ?? []) {
    await addPerson(page, other)
  }
  if (tenant.termEnd !== undefined) {
    await page.getByRole('button', { name: 'Fixed-term' }).click()
  }
  await page.getByRole('textbox', { name: 'Starts' }).fill(tenant.start)
  if (tenant.termEnd !== undefined) {
    await page.getByRole('textbox', { name: 'Ends' }).fill(tenant.termEnd)
  }
  if (tenant.contractNotMade) {
    await page.getByRole('button', { name: 'Not yet', exact: true }).click()
  } else if (tenant.contractMade !== undefined || tenant.lease !== undefined) {
    // A coming tenancy defaults to not made, and the lease needs it made.
    await page.getByRole('button', { name: 'Made', exact: true }).click()
  }
  if (tenant.contractMade !== undefined) {
    await page
      .getByRole('textbox', { name: 'Contract made' })
      .fill(tenant.contractMade)
  }
  const rent = page.getByRole('textbox', { name: 'Monthly rent (€)' })
  if (tenant.rent !== undefined) {
    await rent.fill(tenant.rent)
  } else if ((await rent.inputValue()) === '') {
    // The rent is required: the previous tenancy's suggestion, or 890 €.
    await rent.fill('890')
  }
  await page
    .getByRole('textbox', { name: 'Due day' })
    .fill(tenant.dueDay ?? '5')
  if (tenant.occupants !== undefined) {
    await page
      .getByRole('textbox', { name: 'Occupants' })
      .fill(tenant.occupants)
  }
  if (tenant.deposit !== undefined) {
    await page.getByRole('textbox', { name: 'Deposit €' }).fill(tenant.deposit)
  }
  for (const fee of tenant.keepFees ?? []) {
    await page.getByRole('checkbox', { name: fee }).check()
  }
  if (tenant.ending) {
    const { by, noticeDate, lastDay } = tenant.ending
    await page
      .getByRole('checkbox', { name: /Notice has already been given/ })
      .check()
    if (by !== undefined) {
      await page.getByRole('button', { name: by, exact: true }).click()
    }
    await page.getByRole('textbox', { name: 'Notice date' }).fill(noticeDate)
    if (lastDay !== undefined) {
      await page
        .getByRole('textbox', { name: 'Last day of the tenancy' })
        .fill(lastDay)
    }
  }
  if (tenant.lease !== undefined) {
    await page
      .getByLabel('Take a photo or choose a file')
      .setInputFiles(tenant.lease)
  }
}

/** Adds a tenant through the form and lands on the Tenancy page. */
export async function addTenant(
  page: Page,
  flatId: string,
  tenant: TenantDetails,
) {
  await fillTenant(page, flatId, tenant)
  await page.getByRole('button', { name: 'Save tenant' }).click()
  await expect(page).toHaveURL(new RegExp(`/properties/${flatId}/tenancy$`))
}

export const aino: TenantDetails = {
  name: 'Aino Koski',
  phone: '040 123 4567',
  email: 'aino@example.com',
  contractMade: '12/02/2025',
  start: '01/03/2025',
  rent: '890',
}

/**
 * Changes the current tenancy's rent from the Tenancy page's rent card and
 * lands back on the page. Amount and date as typed.
 */
export async function changeRent(page: Page, amount: string, from: string) {
  await waitForHydration(page)
  await page
    .getByRole('region', { name: 'Rent', exact: true })
    .getByRole('link', { name: 'Change' })
    .click()
  await waitForHydration(page)
  await page.getByRole('textbox', { name: 'New amount (€/month)' }).fill(amount)
  await page.getByRole('textbox', { name: 'Valid from' }).fill(from)
  await page.getByRole('button', { name: 'Save change' }).click()
  await expect(page).toHaveURL(/\/tenancy$/)
}

/**
 * Changes the current tenancy's occupants from the occupants card's dialog.
 * Number and date as typed.
 */
export async function setOccupants(page: Page, persons: string, from: string) {
  await waitForHydration(page)
  await page
    .getByRole('region', { name: 'Occupants' })
    .getByRole('button', { name: 'Change the number of occupants' })
    .click()
  const dialog = page.getByRole('dialog')
  await dialog
    .getByRole('textbox', { name: 'New number of occupants' })
    .fill(persons)
  await dialog.getByRole('textbox', { name: 'Valid from' }).fill(from)
  await dialog.getByRole('button', { name: 'Save change' }).click()
  await expect(dialog).toBeHidden()
}

export interface FeeInput {
  /** The kind's button, e.g. 'Parking space'. */
  kind: string
  /** The description for 'Other'. */
  description?: string
  /** The basis's button, e.g. 'Fixed'; the kind's default otherwise. */
  basis?: string
  /** As typed. */
  amount: string
  /** As typed (dd/mm/yyyy). */
  from: string
}

/** Adds a fee through the fees card's form and lands on the Tenancy page. */
export async function addFee(page: Page, fee: FeeInput) {
  await waitForHydration(page)
  await page
    .getByRole('region', { name: 'Fees on top of the rent' })
    .getByRole('link', { name: 'Add a fee' })
    .click()
  await waitForHydration(page)
  await page.getByRole('button', { name: fee.kind, exact: true }).click()
  if (fee.description !== undefined) {
    await page
      .getByRole('textbox', { name: 'Description' })
      .fill(fee.description)
  }
  if (fee.basis !== undefined) {
    await page.getByRole('button', { name: fee.basis, exact: true }).click()
  }
  await page.getByRole('textbox', { name: /^Amount/ }).fill(fee.amount)
  await page.getByRole('textbox', { name: 'Valid from' }).fill(fee.from)
  await page.getByRole('button', { name: 'Add fee' }).click()
  await expect(page).toHaveURL(TENANCY_PAGE)
}

/** Opens a fee's change form from the fees card; `name` is its label. */
export async function openFee(page: Page, name: string) {
  await waitForHydration(page)
  await page.getByRole('link', { name: `Change the fee: ${name}` }).click()
  await waitForHydration(page)
}

/**
 * Sets a one-off rent for a month from the Tenancy page's rent card, through
 * the form, and lands back on the page. `month` is the English month name.
 */
export async function setOneOffRent(
  page: Page,
  one: { month: string; year: number; amount: string; note?: string },
) {
  await waitForHydration(page)
  await page
    .getByRole('region', { name: 'Rent', exact: true })
    .getByRole('link', { name: 'One-off month' })
    .click()
  await waitForHydration(page)
  await page.getByRole('combobox', { name: 'Month' }).selectOption(one.month)
  await page
    .getByRole('combobox', { name: 'Year' })
    .selectOption(String(one.year))
  await page
    .getByRole('textbox', { name: 'Rent for this month' })
    .fill(one.amount)
  if (one.note !== undefined) {
    await page.getByRole('textbox', { name: 'Note (optional)' }).fill(one.note)
  }
  await page.getByRole('button', { name: 'Save one-off month' }).click()
  await expect(page).toHaveURL(TENANCY_PAGE)
}

/**
 * Adds two tenancies of `year` with a gap between them: Aino's from 1 January
 * to 31 March, and the next tenant's from 1 June. April and May are vacant.
 */
export async function addTenancyGap(page: Page, flatId: string, year: number) {
  await addTenant(page, flatId, {
    name: 'Aino Koski',
    start: `01/01/${String(year)}`,
    rent: '890',
    ending: {
      by: 'Tenant',
      noticeDate: `01/02/${String(year)}`,
      lastDay: `31/03/${String(year)}`,
    },
  })
  await addTenant(page, flatId, {
    name: 'Jaana Virtanen',
    start: `01/06/${String(year)}`,
    rent: '890',
  })
}
